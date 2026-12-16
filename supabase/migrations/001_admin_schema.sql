create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  model text not null,
  power text not null default '',
  condition text not null default '',
  classification text not null default '',
  short_description text not null default '',
  description text not null default '',
  is_available boolean not null default true,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  sale_price numeric(12,2),
  show_price boolean not null default false,
  price_text text not null default 'Consulte',
  payments jsonb not null default '[]'::jsonb,
  installments_max integer not null default 18,
  commercial_notes text not null default '',
  whatsapp_url text not null default '',
  colors jsonb not null default '[]'::jsonb,
  specifications jsonb not null default '[]'::jsonb,
  highlights jsonb not null default '[]'::jsonb,
  differentiators_title text not null default 'Por que escolher',
  differentiators jsonb not null default '[]'::jsonb,
  catalog_payment_text text not null default '',
  image_alt text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_installments_max_range check (installments_max between 0 and 60),
  constraint products_sale_price_nonnegative check (sale_price is null or sale_price >= 0),
  constraint products_json_fields_are_arrays check (
    jsonb_typeof(payments) = 'array'
    and jsonb_typeof(colors) = 'array'
    and jsonb_typeof(specifications) = 'array'
    and jsonb_typeof(highlights) = 'array'
    and jsonb_typeof(differentiators) = 'array'
  )
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  source_url text,
  storage_path text,
  alt text not null default '',
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  constraint product_images_has_source check (
    (source_url is not null and storage_path is null)
    or (source_url is null and storage_path is not null)
  )
);

create unique index if not exists product_images_one_primary
  on public.product_images(product_id) where is_primary;

create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  source_key text unique,
  source text not null default 'manual',
  customer_name text not null,
  comment text not null,
  rating integer not null default 5 check (rating between 1 and 5),
  review_date text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.customer_reviews add column if not exists sort_order integer not null default 0;

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default true,
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists customer_reviews_set_updated_at on public.customer_reviews;
create trigger customer_reviews_set_updated_at before update on public.customer_reviews
for each row execute function public.set_updated_at();

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at before update on public.site_settings
for each row execute function public.set_updated_at();

create or replace function public.is_rx_admin()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false);
$$;

alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.customer_reviews enable row level security;
alter table public.site_settings enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products" on public.products
for select to anon, authenticated using (is_active);

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products
for all to authenticated using (public.is_rx_admin()) with check (public.is_rx_admin());

drop policy if exists "Public can read active product images" on public.product_images;
create policy "Public can read active product images" on public.product_images
for select to anon, authenticated using (
  exists (select 1 from public.products p where p.id = product_id and p.is_active)
);

drop policy if exists "Admins manage product images" on public.product_images;
create policy "Admins manage product images" on public.product_images
for all to authenticated using (public.is_rx_admin()) with check (public.is_rx_admin());

drop policy if exists "Public can read active reviews" on public.customer_reviews;
create policy "Public can read active reviews" on public.customer_reviews
for select to anon, authenticated using (is_active);

drop policy if exists "Admins manage reviews" on public.customer_reviews;
create policy "Admins manage reviews" on public.customer_reviews
for all to authenticated using (public.is_rx_admin()) with check (public.is_rx_admin());

drop policy if exists "Public can read public settings" on public.site_settings;
create policy "Public can read public settings" on public.site_settings
for select to anon, authenticated using (is_public);

drop policy if exists "Admins manage settings" on public.site_settings;
create policy "Admins manage settings" on public.site_settings
for all to authenticated using (public.is_rx_admin()) with check (public.is_rx_admin());

grant select on public.products, public.product_images, public.customer_reviews, public.site_settings
  to anon, authenticated;
grant insert, update, delete on public.products, public.product_images, public.customer_reviews, public.site_settings
  to authenticated;
grant all on public.products, public.product_images, public.customer_reviews, public.site_settings
  to service_role;
revoke all on function public.is_rx_admin() from public, anon;
grant execute on function public.is_rx_admin() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read product image objects" on storage.objects;
create policy "Public can read product image objects" on storage.objects
for select to anon, authenticated using (bucket_id = 'product-images');

create or replace function public.admin_save_product(p_product jsonb, p_images jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
  v_image jsonb;
begin
  v_id := nullif(p_product ->> 'id', '')::uuid;

  if v_id is null then
    insert into public.products (
      slug, name, category, model, power, condition, classification,
      short_description, description, is_available, is_active, is_featured,
      sale_price, show_price, price_text, payments, installments_max,
      commercial_notes, whatsapp_url, colors, specifications, highlights,
      differentiators_title, differentiators, catalog_payment_text, image_alt,
      sort_order
    ) values (
      p_product ->> 'slug', p_product ->> 'name', p_product ->> 'category',
      p_product ->> 'model', coalesce(p_product ->> 'power', ''),
      coalesce(p_product ->> 'condition', ''),
      coalesce(p_product ->> 'classification', ''),
      coalesce(p_product ->> 'short_description', ''),
      coalesce(p_product ->> 'description', ''),
      coalesce((p_product ->> 'is_available')::boolean, true),
      coalesce((p_product ->> 'is_active')::boolean, true),
      coalesce((p_product ->> 'is_featured')::boolean, false),
      nullif(p_product ->> 'sale_price', '')::numeric,
      coalesce((p_product ->> 'show_price')::boolean, false),
      coalesce(p_product ->> 'price_text', 'Consulte'),
      coalesce(p_product -> 'payments', '[]'::jsonb),
      coalesce((p_product ->> 'installments_max')::integer, 18),
      coalesce(p_product ->> 'commercial_notes', ''),
      coalesce(p_product ->> 'whatsapp_url', ''),
      coalesce(p_product -> 'colors', '[]'::jsonb),
      coalesce(p_product -> 'specifications', '[]'::jsonb),
      coalesce(p_product -> 'highlights', '[]'::jsonb),
      coalesce(p_product ->> 'differentiators_title', 'Por que escolher'),
      coalesce(p_product -> 'differentiators', '[]'::jsonb),
      coalesce(p_product ->> 'catalog_payment_text', ''),
      coalesce(p_product ->> 'image_alt', ''),
      coalesce((p_product ->> 'sort_order')::integer, 0)
    ) returning id into v_id;
  else
    update public.products set
      slug = p_product ->> 'slug',
      name = p_product ->> 'name',
      category = p_product ->> 'category',
      model = p_product ->> 'model',
      power = coalesce(p_product ->> 'power', ''),
      condition = coalesce(p_product ->> 'condition', ''),
      classification = coalesce(p_product ->> 'classification', ''),
      short_description = coalesce(p_product ->> 'short_description', ''),
      description = coalesce(p_product ->> 'description', ''),
      is_available = coalesce((p_product ->> 'is_available')::boolean, true),
      is_active = coalesce((p_product ->> 'is_active')::boolean, true),
      is_featured = coalesce((p_product ->> 'is_featured')::boolean, false),
      sale_price = nullif(p_product ->> 'sale_price', '')::numeric,
      show_price = coalesce((p_product ->> 'show_price')::boolean, false),
      price_text = coalesce(p_product ->> 'price_text', 'Consulte'),
      payments = coalesce(p_product -> 'payments', '[]'::jsonb),
      installments_max = coalesce((p_product ->> 'installments_max')::integer, 18),
      commercial_notes = coalesce(p_product ->> 'commercial_notes', ''),
      whatsapp_url = coalesce(p_product ->> 'whatsapp_url', ''),
      colors = coalesce(p_product -> 'colors', '[]'::jsonb),
      specifications = coalesce(p_product -> 'specifications', '[]'::jsonb),
      highlights = coalesce(p_product -> 'highlights', '[]'::jsonb),
      differentiators_title = coalesce(p_product ->> 'differentiators_title', 'Por que escolher'),
      differentiators = coalesce(p_product -> 'differentiators', '[]'::jsonb),
      catalog_payment_text = coalesce(p_product ->> 'catalog_payment_text', ''),
      image_alt = coalesce(p_product ->> 'image_alt', ''),
      sort_order = coalesce((p_product ->> 'sort_order')::integer, 0)
    where id = v_id;

    if not found then
      raise exception 'Product not found';
    end if;
  end if;

  delete from public.product_images where product_id = v_id;

  for v_image in select value from jsonb_array_elements(coalesce(p_images, '[]'::jsonb))
  loop
    insert into public.product_images (
      product_id, source_url, storage_path, alt, sort_order, is_primary
    ) values (
      v_id,
      nullif(v_image ->> 'source_url', ''),
      nullif(v_image ->> 'storage_path', ''),
      coalesce(v_image ->> 'alt', ''),
      coalesce((v_image ->> 'sort_order')::integer, 0),
      coalesce((v_image ->> 'is_primary')::boolean, false)
    );
  end loop;

  return v_id;
end;
$$;

revoke all on function public.admin_save_product(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.admin_save_product(jsonb, jsonb) to service_role;
