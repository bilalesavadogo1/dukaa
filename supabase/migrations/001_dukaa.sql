-- Dukaa schema — exécuter une seule fois dans Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.boutiques (
  id uuid primary key default gen_random_uuid(),
  proprietaire uuid not null unique references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  nom text not null check (char_length(nom) between 2 and 80),
  whatsapp text not null check (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  devise text not null default 'CDF' check (devise in ('CDF','USD','XAF','XOF','KES','RWF','UGX','TZS','BIF','NGN','GHS')),
  description text not null default '',
  ville text not null default '',
  logo_url text,
  theme_couleur text not null default '#0B6B4F' check (theme_couleur ~ '^#[0-9A-Fa-f]{6}$'),
  theme_mode text not null default 'clair' check (theme_mode in ('clair','sombre')),
  essai_jusqu_a timestamptz not null default (now() + interval '14 days'),
  abonnement_actif boolean not null default false,
  abonnement_jusqu_au timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.produits (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques(id) on delete cascade,
  nom text not null check (char_length(nom) between 1 and 100),
  description text not null default '',
  prix bigint not null check (prix > 0),
  photo_url text,
  categorie text not null default '',
  actif boolean not null default true,
  ordre integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists produits_boutique_actif_idx on public.produits(boutique_id, actif, ordre);

create table if not exists public.commandes (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques(id) on delete restrict,
  numero text not null,
  client_nom text not null,
  client_tel text not null,
  adresse text not null default '',
  note text not null default '',
  articles jsonb not null,
  total bigint not null check (total > 0),
  statut text not null default 'nouvelle' check (statut in ('nouvelle','en_preparation','livree','annulee')),
  created_at timestamptz not null default now(),
  unique(boutique_id, numero)
);
create index if not exists commandes_boutique_date_idx on public.commandes(boutique_id, created_at desc);

-- Table privée utilisée pour limiter les tentatives par numéro de téléphone.
create table if not exists public.limites_commandes (
  id bigserial primary key,
  boutique_id uuid not null references public.boutiques(id) on delete cascade,
  telephone text not null,
  created_at timestamptz not null default now()
);
create index if not exists limites_commandes_recent_idx on public.limites_commandes(boutique_id, telephone, created_at desc);
alter table public.limites_commandes enable row level security;
revoke all on public.limites_commandes from anon, authenticated;

alter table public.boutiques enable row level security;
alter table public.produits enable row level security;
alter table public.commandes enable row level security;

drop policy if exists "boutiques publiques en lecture" on public.boutiques;
create policy "boutiques publiques en lecture" on public.boutiques for select to anon, authenticated using (true);
drop policy if exists "proprietaire cree sa boutique" on public.boutiques;
create policy "proprietaire cree sa boutique" on public.boutiques for insert to authenticated with check (proprietaire = auth.uid());
drop policy if exists "proprietaire modifie sa boutique" on public.boutiques;
create policy "proprietaire modifie sa boutique" on public.boutiques for update to authenticated using (proprietaire = auth.uid()) with check (proprietaire = auth.uid());
-- Pas de suppression de boutique depuis le navigateur.

drop policy if exists "produits actifs publics" on public.produits;
create policy "produits actifs publics" on public.produits for select to anon, authenticated
using (actif = true or exists(select 1 from public.boutiques b where b.id = boutique_id and b.proprietaire = auth.uid()));
drop policy if exists "proprietaire ajoute ses produits" on public.produits;
create policy "proprietaire ajoute ses produits" on public.produits for insert to authenticated
with check (exists(select 1 from public.boutiques b where b.id = boutique_id and b.proprietaire = auth.uid()));
drop policy if exists "proprietaire modifie ses produits" on public.produits;
create policy "proprietaire modifie ses produits" on public.produits for update to authenticated
using (exists(select 1 from public.boutiques b where b.id = boutique_id and b.proprietaire = auth.uid()))
with check (exists(select 1 from public.boutiques b where b.id = boutique_id and b.proprietaire = auth.uid()));
drop policy if exists "proprietaire supprime ses produits" on public.produits;
create policy "proprietaire supprime ses produits" on public.produits for delete to authenticated
using (exists(select 1 from public.boutiques b where b.id = boutique_id and b.proprietaire = auth.uid()));

drop policy if exists "proprietaire lit ses commandes" on public.commandes;
create policy "proprietaire lit ses commandes" on public.commandes for select to authenticated
using (exists(select 1 from public.boutiques b where b.id = boutique_id and b.proprietaire = auth.uid()));
drop policy if exists "proprietaire change statut commande" on public.commandes;
create policy "proprietaire change statut commande" on public.commandes for update to authenticated
using (exists(select 1 from public.boutiques b where b.id = boutique_id and b.proprietaire = auth.uid()))
with check (exists(select 1 from public.boutiques b where b.id = boutique_id and b.proprietaire = auth.uid()));
-- Aucun INSERT ni DELETE direct sur commandes pour anon/authenticated.
revoke insert, delete on public.commandes from anon, authenticated;
grant select, update on public.commandes to authenticated;
grant select on public.boutiques, public.produits to anon, authenticated;
grant insert, update on public.boutiques, public.produits to authenticated;
grant delete on public.produits to authenticated;

-- Storage public en lecture ; chaque commerçant n'écrit que dans le dossier de son UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produits','produits',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true, file_size_limit=2097152, allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "images publiques en lecture" on storage.objects;
create policy "images publiques en lecture" on storage.objects for select to anon, authenticated using (bucket_id='produits');
drop policy if exists "commercant ajoute ses images" on storage.objects;
create policy "commercant ajoute ses images" on storage.objects for insert to authenticated
with check (bucket_id='produits' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "commercant modifie ses images" on storage.objects;
create policy "commercant modifie ses images" on storage.objects for update to authenticated
using (bucket_id='produits' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id='produits' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "commercant supprime ses images" on storage.objects;
create policy "commercant supprime ses images" on storage.objects for delete to authenticated
using (bucket_id='produits' and (storage.foldername(name))[1] = auth.uid()::text);

-- Fonction publique de commande : prix relus côté serveur, panier borné, limitation par téléphone.
create or replace function public.passer_commande(
  p_slug text,
  p_articles jsonb,
  p_nom text,
  p_tel text,
  p_adresse text default '',
  p_note text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_shop public.boutiques%rowtype;
  v_total bigint := 0;
  v_items jsonb := '[]'::jsonb;
  v_item jsonb;
  v_product public.produits%rowtype;
  v_qty integer;
  v_count integer := 0;
  v_num text;
  v_phone text := regexp_replace(coalesce(p_tel,''), '[^0-9+]', '', 'g');
  v_order_id uuid;
  v_now timestamptz := now();
begin
  if p_nom is null or char_length(trim(p_nom)) < 2 or char_length(p_nom) > 100 then
    raise exception 'Nom client invalide';
  end if;
  if char_length(v_phone) < 8 or char_length(v_phone) > 20 then
    raise exception 'Téléphone client invalide';
  end if;
  if p_articles is null or jsonb_typeof(p_articles) <> 'array' or jsonb_array_length(p_articles) = 0 then
    raise exception 'Le panier est vide';
  end if;
  if jsonb_array_length(p_articles) > 50 then raise exception 'Trop de lignes dans le panier'; end if;

  select * into v_shop from public.boutiques where slug = p_slug;
  if not found then raise exception 'Boutique introuvable'; end if;
  if not (v_shop.abonnement_actif and v_shop.abonnement_jusqu_au > v_now)
     and v_shop.essai_jusqu_a <= v_now then
    raise exception 'Cette boutique ne peut pas recevoir de commandes pour le moment';
  end if;

  delete from public.limites_commandes where created_at < v_now - interval '1 day';
  if (select count(*) from public.limites_commandes
      where boutique_id=v_shop.id and telephone=v_phone and created_at > v_now - interval '10 minutes') >= 20 then
    raise exception 'Trop de commandes. Réessayez dans quelques minutes.';
  end if;

  for v_item in select value from jsonb_array_elements(p_articles) loop
    if coalesce(v_item->>'produit_id','') = '' then raise exception 'Produit invalide'; end if;
    begin v_qty := (v_item->>'quantite')::integer; exception when others then raise exception 'Quantité invalide'; end;
    if v_qty < 1 or v_qty > 99 then raise exception 'Quantité invalide'; end if;
    select * into v_product from public.produits
      where id = (v_item->>'produit_id')::uuid and boutique_id=v_shop.id and actif=true;
    if not found then raise exception 'Un produit n’est plus disponible'; end if;
    v_total := v_total + v_product.prix * v_qty;
    v_count := v_count + v_qty;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'produit_id',v_product.id,'nom',v_product.nom,'prix',v_product.prix,'quantite',v_qty
    ));
  end loop;
  if v_count > 200 then raise exception 'Quantité totale trop élevée'; end if;
  v_num := upper(substr(encode(gen_random_bytes(4),'hex'),1,4));
  insert into public.commandes(boutique_id,numero,client_nom,client_tel,adresse,note,articles,total)
  values(v_shop.id,v_num,trim(p_nom),v_phone,left(coalesce(p_adresse,''),250),left(coalesce(p_note,''),500),v_items,v_total)
  returning id into v_order_id;
  insert into public.limites_commandes(boutique_id,telephone) values(v_shop.id,v_phone);
  return jsonb_build_object('id',v_order_id,'numero',v_num,'total',v_total,'devise',v_shop.devise,'whatsapp',v_shop.whatsapp);
end;
$$;
revoke all on function public.passer_commande(text,jsonb,text,text,text,text) from public;
grant execute on function public.passer_commande(text,jsonb,text,text,text,text) to anon, authenticated;

-- Realtime pour les nouvelles commandes du tableau de bord.
do $$ begin
  alter publication supabase_realtime add table public.commandes;
exception when duplicate_object then null;
when undefined_object then null;
end $$;

-- La fonction RPC s'exécute avec les droits de son propriétaire ; ne pas donner accès à la table de limitation.
