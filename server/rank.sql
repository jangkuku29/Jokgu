-- 족구 온라인 랭킹 (한 번만 실행하면 돼요. 다시 실행해도 괜찮아요)
create table if not exists public.jk_player(
  id text primary key, name text not null, mid text, at timestamptz, day date, dn int not null default 0, made timestamptz not null default now());
create unique index if not exists jk_player_name on public.jk_player(lower(name));
create table if not exists public.jk_point(
  id text not null references public.jk_player(id) on delete cascade, board text not null check(board in('vs','net')), mon text not null,
  pts int not null default 0, w int not null default 0, g int not null default 0, at timestamptz not null default now(), primary key(id,board,mon));
create index if not exists jk_point_top on public.jk_point(board,mon,pts desc,at);
alter table public.jk_player enable row level security;
alter table public.jk_point enable row level security;
revoke all on public.jk_player,public.jk_point from anon,authenticated;

create or replace function public.jk_id(p_key text) returns text language sql immutable set search_path='' as
$$ select case when p_key ~ '^[a-z0-9]{32}$' then encode(sha256(convert_to(p_key,'UTF8')),'hex') end $$;

-- 이름 올리기, 이름 바꾸기
create or replace function public.jk_join(p_key text,p_name text) returns json language plpgsql security definer set search_path='' as $$
declare i text:=public.jk_id(p_key); n text:=btrim(regexp_replace(coalesce(p_name,''),'[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 _.!?-]','','g'));
begin
  if i is null then return json_build_object('err','key'); end if;
  n:=btrim(regexp_replace(n,' +',' ','g'));
  if char_length(n)<2 or char_length(n)>8 then return json_build_object('err','len'); end if;
  if lower(replace(n,' ','')) ~ '(시발|씨발|씨바|ㅅㅂ|병신|ㅂㅅ|지랄|개새|새끼|좆|보지|자지|섹스|느금|니애미|니미|창녀|걸레|fuck|shit|sex|bitch|운영자|관리자|admin)' then return json_build_object('err','bad'); end if;
  if exists(select 1 from public.jk_player where id=i) then update public.jk_player set name=n where id=i;
  else
    if (select count(*) from public.jk_player where made>now()-interval '1 minute')>=30 then return json_build_object('err','busy'); end if;
    insert into public.jk_player(id,name) values(i,n);
  end if;
  return json_build_object('ok',1,'name',n);
exception when unique_violation then return json_build_object('err','dup');
end $$;

-- 경기 결과 하나 더하기. 점수는 폰이 아니라 여기서 정한다
-- 종류: v 1:1, t 토너먼트 한 경기, c 토너먼트 우승, n 같이하기 대결, m 같이하기 한 팀(컴퓨터 상대)
create or replace function public.jk_add(p_key text,p_mid text,p_kind text,p_diff int,p_goal int,p_win boolean) returns json language plpgsql security definer set search_path='' as $$
declare i text:=public.jk_id(p_key); p public.jk_player; b text; s int:=0; k text; td date:=(now() at time zone 'Asia/Seoul')::date; m text:=to_char(now() at time zone 'Asia/Seoul','YYYY-MM');
begin
  if (i is null or p_win is null or p_mid !~ '^[a-z0-9]{8,24}$' or p_kind not in('v','t','c','n','m') or p_diff not in(0,1,2) or p_goal not in(5,11,15)) is not false then return json_build_object('err','bad'); end if;
  select * into p from public.jk_player where id=i for update;
  if not found then return json_build_object('err','none'); end if;
  if p.mid=p_mid then return json_build_object('ok',1,'add',0,'same',1); end if;
  if p.at>now()-interval '40 seconds' then return json_build_object('err','wait'); end if;
  if p.day=td and p.dn>=100 then return json_build_object('err','day'); end if;
  if p_kind in('v','t','c') then b:='vs'; if p_win then s:=(p_diff+1)*(case p_goal when 5 then 1 when 11 then 2 else 3 end)+(case when p_kind='c' then 10 else 0 end); end if;
  else b:='net'; s:=case when p_kind='n' then (case when p_win then 3 else 1 end) when p_win then 1 else 0 end; end if;
  update public.jk_player set mid=p_mid,at=now(),day=td,dn=case when day=td then dn+1 else 1 end where id=i;
  foreach k in array array['all',m] loop
    insert into public.jk_point as q(id,board,mon,pts,w,g) values(i,b,k,s,p_win::int,1)
    on conflict(id,board,mon) do update set pts=q.pts+excluded.pts,w=q.w+excluded.w,g=q.g+1,at=case when excluded.pts>0 then now() else q.at end;
  end loop;
  return json_build_object('ok',1,'add',s,'board',b,'rank',(select 1+count(*) from public.jk_point o join public.jk_point e on e.id=i and e.board=b and e.mon=m where o.board=b and o.mon=m and (o.pts>e.pts or o.pts=e.pts and o.at<e.at)));
end $$;

-- 순위표 보기 (위에서 50명과 나)
create or replace function public.jk_top(p_board text,p_all boolean,p_key text default null) returns json language sql stable security definer set search_path='' as $$
  with z as(select row_number() over(order by q.pts desc,q.at) r,p.name n,q.pts p,q.w w,q.g g,coalesce(q.id=public.jk_id(p_key),false) me
    from public.jk_point q join public.jk_player p on p.id=q.id where q.board=p_board and q.pts>0 and q.mon=case when p_all then 'all' else to_char(now() at time zone 'Asia/Seoul','YYYY-MM') end)
  select json_build_object('top',coalesce((select json_agg(z order by z.r) from z where z.r<=50),'[]'::json),'me',(select row_to_json(z) from z where z.me),'cnt',(select count(*) from z),
    'mon',to_char(now() at time zone 'Asia/Seoul','YYYY-MM'),'name',(select name from public.jk_player where id=public.jk_id(p_key)))
$$;

-- 랭킹에서 내 이름과 점수 지우기
create or replace function public.jk_quit(p_key text) returns json language plpgsql security definer set search_path='' as $$
begin delete from public.jk_player where id=public.jk_id(p_key); return json_build_object('ok',1); end $$;

revoke all on function public.jk_id(text),public.jk_join(text,text),public.jk_add(text,text,text,int,int,boolean),public.jk_top(text,boolean,text),public.jk_quit(text) from public,anon,authenticated;
grant usage on schema public to anon;
grant execute on function public.jk_join(text,text),public.jk_add(text,text,text,int,int,boolean),public.jk_top(text,boolean,text),public.jk_quit(text) to anon;
notify pgrst,'reload schema';
select '랭킹 준비 끝!' as "결과";
