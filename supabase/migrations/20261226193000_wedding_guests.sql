-- Run the entire file in the Supabase SQL Editor.
begin;
set local lock_timeout = '5s';

alter table public.wedding_guests
  add column if not exists attendance_type text,
  add column if not exists with_children boolean,
  add column if not exists allergies text,
  add column if not exists drinks text[],
  add column if not exists wine_color text[],
  add column if not exists wine_sweetness text[];

-- Keep the original values of migrated rows outside the public API.
create schema if not exists wedding_private;
revoke all on schema wedding_private from public, anon, authenticated;
create table if not exists wedding_private.original_rsvp (
  id bigint primary key, original jsonb not null
);
revoke all on wedding_private.original_rsvp from public, anon, authenticated;
alter table wedding_private.original_rsvp enable row level security;

create or replace function wedding_private.split_rsvp()
returns trigger language plpgsql security invoker
set search_path = pg_catalog as $$
declare
  suffix text[];
  wine text[];
  sep constant text := ' · Аллергия — ';
  pos integer;
begin
  suffix := regexp_match(new.guest_name,
    ' · (ЗАГС и банкет|только ЗАГС|банкет|не приду)( \(с детьми\))?$');
  if suffix is not null and new.attendance_type is null then
    new.guest_name := left(new.guest_name,
      -(3 + length(suffix[1]) + coalesce(length(suffix[2]),0)));
    new.attendance_type := suffix[1];
    if new.attending and new.with_children is null then
      if suffix[2] is not null then
        new.with_children := true;
      elsif tg_op = 'INSERT' then
        -- Current form requires an explicit yes/no. Old versions did not.
        new.with_children := false;
      end if;
    end if;
  elsif new.attending is false and new.attendance_type is null then
    new.attendance_type := 'не приду';
  end if;

  pos := strpos(new.meal, sep);
  if pos > 1 and new.allergies is null then
    new.allergies := substr(new.meal, pos + length(sep));
    new.meal := left(new.meal, pos - 1);
  end if;

  if new.drink is not null and new.drinks is null then
    wine := regexp_match(new.drink, 'Вино \(([^()/]+) / ([^()/]+)\)');
    if wine is not null then
      new.wine_color := string_to_array(wine[1], ', ');
      new.wine_sweetness := string_to_array(wine[2], ', ');
      new.drinks := string_to_array(replace(new.drink,
        'Вино (' || wine[1] || ' / ' || wine[2] || ')', 'Вино'), ', ');
    else
      new.drinks := string_to_array(new.drink, ', ');
    end if;
  end if;
  return new;
end;
$$;
revoke all on function wedding_private.split_rsvp() from public, anon, authenticated;

-- Validate the actual trigger on temporary data only.
create temporary table rsvp_check (like public.wedding_guests) on commit drop;
create trigger check_rsvp before insert on rsvp_check
for each row execute function wedding_private.split_rsvp();
insert into rsvp_check(id,guest_name,attending,meal,drink,created_at) values
(1,'A · банкет (с детьми)',true,'Мясо · Аллергия — пример',
 'Вино (Красное, Белое / Полусладкое, Полусухое), Виски',now()),
(2,'B · только ЗАГС',true,null,null,now()),
(3,'C · не приду',false,null,null,now()),
(4,'D · ЗАГС и банкет',true,'Рыба · Аллергия — Нет','Водка',now());
do $$
begin
  if (select count(*) from pg_temp.rsvp_check where
    (id=1 and guest_name='A' and attendance_type='банкет' and with_children
     and meal='Мясо' and allergies='пример' and drinks=array['Вино','Виски']
     and wine_color=array['Красное','Белое']
     and wine_sweetness=array['Полусладкое','Полусухое'])
    or (id=2 and guest_name='B' and attendance_type='только ЗАГС' and not with_children)
    or (id=3 and guest_name='C' and attendance_type='не приду' and with_children is null)
    or (id=4 and guest_name='D' and attendance_type='ЗАГС и банкет' and allergies='Нет')
  ) <> 4 then raise exception 'RSVP check failed'; end if;
end $$;

drop trigger if exists split_old_rsvp on public.wedding_guests;
create trigger split_old_rsvp before update of guest_name on public.wedding_guests
for each row execute function wedding_private.split_rsvp();

with saved as (
  insert into wedding_private.original_rsvp(id,original)
  select g.id,to_jsonb(g) from public.wedding_guests g
  where attendance_type is null and drinks is null and allergies is null
  on conflict (id) do nothing returning id
)
update public.wedding_guests g set guest_name=g.guest_name
from saved where g.id=saved.id;

drop trigger split_old_rsvp on public.wedding_guests;
drop trigger if exists split_new_rsvp on public.wedding_guests;
create trigger split_new_rsvp before insert on public.wedding_guests
for each row execute function wedding_private.split_rsvp();
notify pgrst, 'reload schema';
commit;

select count(*) as total, count(attendance_type) as known_attendance,
       count(with_children) as known_children, count(allergies) as known_allergies
from public.wedding_guests;
