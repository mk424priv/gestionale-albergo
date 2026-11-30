-- Gestionale Albergo-Ristorante: schema iniziale multi-struttura.
-- Ogni dato porta struttura_id; le policy RLS lasciano leggere e scrivere
-- solo ai membri di quella struttura, secondo il ruolo.


-- Strutture e membri ---------------------------------------------------------

create type ruolo_membro as enum ('titolare', 'reception', 'cameriere', 'commercialista');

create table strutture (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  ragione_sociale text,
  partita_iva text check (partita_iva is null or partita_iva ~ '^\d{11}$'),
  indirizzo text,
  comune text,
  provincia text check (provincia is null or provincia ~ '^[A-Z]{2}$'),
  regione text,
  cin text,
  moduli jsonb not null default '{"albergo": true, "ristorante": true}',
  created_at timestamptz not null default now()
);

create table membri (
  struttura_id uuid not null references strutture on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  ruolo ruolo_membro not null,
  created_at timestamptz not null default now(),
  primary key (struttura_id, user_id)
);
create index on membri (user_id);

-- Vero se l'utente corrente è membro della struttura con uno dei ruoli dati
-- (tutti i ruoli se l'elenco è vuoto). SECURITY DEFINER per non ricadere
-- nelle policy di "membri" stessa.
create function is_membro(s uuid, ruoli ruolo_membro[] default '{}')
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from membri m
    where m.struttura_id = s
      and m.user_id = auth.uid()
      and (cardinality(ruoli) = 0 or m.ruolo = any (ruoli))
  )
$$;

-- Crea una struttura e rende titolare chi la crea.
create function crea_struttura(nome text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  nuova uuid;
begin
  if auth.uid() is null then
    raise exception 'Accesso richiesto';
  end if;
  insert into strutture (nome) values (nome) returning id into nuova;
  insert into membri (struttura_id, user_id, ruolo) values (nuova, auth.uid(), 'titolare');
  return nuova;
end;
$$;

-- Unità e prenotazioni -------------------------------------------------------

create table unita (
  struttura_id uuid not null references strutture on delete cascade,
  id text not null,
  label text not null,
  tipo text not null check (tipo in ('camera', 'appartamento')),
  posti_letto int not null check (posti_letto between 1 and 50),
  ordine int not null default 0,
  primary key (struttura_id, id)
);

create table prenotazioni (
  id uuid primary key default gen_random_uuid(),
  struttura_id uuid not null references strutture on delete cascade,
  unita_id text not null,
  guest_name text not null,
  check_in date not null,
  check_out date not null,
  phone text,
  email text,
  notes text,
  status text not null check (status in ('confermata', 'opzione', 'in_attesa', 'da_confermare')),
  created_at timestamptz not null default now(),
  check (check_out > check_in),
  foreign key (struttura_id, unita_id) references unita (struttura_id, id)
);
create index on prenotazioni (struttura_id, check_in);

-- Ospiti (dati per Alloggiati Web, ISTAT e imposta di soggiorno) -------------

create table ospiti (
  id uuid primary key default gen_random_uuid(),
  struttura_id uuid not null references strutture on delete cascade,
  prenotazione_id uuid not null references prenotazioni on delete cascade,
  tipo text not null check (tipo in ('ospite_singolo', 'capo_famiglia', 'capo_gruppo', 'familiare', 'membro_gruppo')),
  cognome text not null,
  nome text not null,
  sesso char(1) not null check (sesso in ('M', 'F')),
  data_nascita date,
  stato_nascita text,
  comune_nascita text,
  provincia_nascita text,
  cittadinanza text,
  doc_tipo text,
  doc_numero text,
  doc_luogo_rilascio text,
  ordine int not null default 0,
  created_at timestamptz not null default now()
);
create index on ospiti (prenotazione_id);

-- Alloggiati Web -------------------------------------------------------------

-- Credenziali del portale. Password e WSKey stanno nel Vault di Supabase:
-- qui solo i riferimenti. Nessuna policy: le legge solo la funzione server.
create table alloggiati_credenziali (
  struttura_id uuid primary key references strutture on delete cascade,
  utente text not null,
  password_secret uuid not null,
  wskey_secret uuid not null,
  aggiornate_il timestamptz not null default now()
);

-- Per l'app: dice solo se le credenziali ci sono e quale utente usano.
create function alloggiati_credenziali_stato(s uuid)
returns table (configurate boolean, utente text, aggiornate_il timestamptz)
language sql stable security definer set search_path = public
as $$
  select true, c.utente, c.aggiornate_il
  from alloggiati_credenziali c
  where c.struttura_id = s and is_membro(s, '{titolare}')
$$;

create table alloggiati_invii (
  id uuid primary key default gen_random_uuid(),
  struttura_id uuid not null references strutture on delete cascade,
  data_arrivo date not null,
  modo text not null check (modo in ('file', 'servizio')),
  inviato_il timestamptz not null default now(),
  inviato_da uuid references auth.users,
  schedine int not null,
  schedine_valide int,
  esito text,
  errori jsonb,
  protocollo text,
  prenotazioni uuid[] not null default '{}'
);
create index on alloggiati_invii (struttura_id, data_arrivo);

-- Ricevute PDF giornaliere (il portale le conserva solo 30 giorni).
create table alloggiati_ricevute (
  struttura_id uuid not null references strutture on delete cascade,
  data date not null,
  storage_path text not null,
  scaricata_il timestamptz not null default now(),
  primary key (struttura_id, data)
);

-- Tabelle ufficiali, uguali per tutti -----------------------------------------

create table luoghi (
  codice text primary key,
  descrizione text not null,
  provincia text,
  soppresso boolean not null default false
);
create index on luoghi (descrizione);

create table tipi_documento (
  codice text primary key,
  descrizione text not null
);

-- RLS ------------------------------------------------------------------------

alter table strutture enable row level security;
alter table membri enable row level security;
alter table unita enable row level security;
alter table prenotazioni enable row level security;
alter table ospiti enable row level security;
alter table alloggiati_credenziali enable row level security;
alter table alloggiati_invii enable row level security;
alter table alloggiati_ricevute enable row level security;
alter table luoghi enable row level security;
alter table tipi_documento enable row level security;

create policy "membri leggono la struttura" on strutture
  for select to authenticated using (is_membro(id));
create policy "titolare modifica la struttura" on strutture
  for update to authenticated using (is_membro(id, '{titolare}')) with check (is_membro(id, '{titolare}'));

create policy "membri vedono i colleghi" on membri
  for select to authenticated using (is_membro(struttura_id));
create policy "titolare gestisce i membri" on membri
  for all to authenticated using (is_membro(struttura_id, '{titolare}')) with check (is_membro(struttura_id, '{titolare}'));

create policy "membri leggono le unità" on unita
  for select to authenticated using (is_membro(struttura_id));
create policy "titolare gestisce le unità" on unita
  for all to authenticated using (is_membro(struttura_id, '{titolare}')) with check (is_membro(struttura_id, '{titolare}'));

create policy "membri leggono le prenotazioni" on prenotazioni
  for select to authenticated using (is_membro(struttura_id));
create policy "titolare e reception gestiscono le prenotazioni" on prenotazioni
  for all to authenticated using (is_membro(struttura_id, '{titolare,reception}')) with check (is_membro(struttura_id, '{titolare,reception}'));

-- I dati personali degli ospiti non li vedono camerieri e commercialista.
create policy "titolare e reception gestiscono gli ospiti" on ospiti
  for all to authenticated using (is_membro(struttura_id, '{titolare,reception}')) with check (is_membro(struttura_id, '{titolare,reception}'));

create policy "titolare e reception leggono gli invii" on alloggiati_invii
  for select to authenticated using (is_membro(struttura_id, '{titolare,reception}'));
create policy "titolare e reception registrano invii da file" on alloggiati_invii
  for insert to authenticated with check (is_membro(struttura_id, '{titolare,reception}') and modo = 'file');

create policy "titolare e reception leggono le ricevute" on alloggiati_ricevute
  for select to authenticated using (is_membro(struttura_id, '{titolare,reception}'));

create policy "tutti leggono i luoghi" on luoghi for select to authenticated using (true);
create policy "tutti leggono i documenti" on tipi_documento for select to authenticated using (true);

-- Archivio privato delle ricevute PDF: percorso {struttura_id}/alloggiati/{data}.pdf
insert into storage.buckets (id, name, public) values ('ricevute', 'ricevute', false)
on conflict (id) do nothing;

create policy "titolare e reception scaricano le ricevute" on storage.objects
  for select to authenticated
  using (bucket_id = 'ricevute' and is_membro(((storage.foldername(name))[1])::uuid, '{titolare,reception}'));

-- Credenziali Alloggiati nel Vault ------------------------------------------
-- Solo la funzione server (service_role) può scriverle e leggerle in chiaro.

create function alloggiati_salva_credenziali(s uuid, p_utente text, p_password text, p_wskey text)
returns void
language plpgsql security definer set search_path = public, vault
as $$
declare
  c alloggiati_credenziali%rowtype;
begin
  select * into c from alloggiati_credenziali where struttura_id = s;
  if found then
    perform vault.update_secret(c.password_secret, p_password);
    perform vault.update_secret(c.wskey_secret, p_wskey);
    update alloggiati_credenziali set utente = p_utente, aggiornate_il = now() where struttura_id = s;
  else
    insert into alloggiati_credenziali (struttura_id, utente, password_secret, wskey_secret)
    values (
      s,
      p_utente,
      vault.create_secret(p_password, 'alloggiati_password_' || s),
      vault.create_secret(p_wskey, 'alloggiati_wskey_' || s)
    );
  end if;
end;
$$;

create function alloggiati_leggi_credenziali(s uuid)
returns table (utente text, password text, wskey text)
language sql security definer set search_path = public, vault
as $$
  select c.utente, p.decrypted_secret, k.decrypted_secret
  from alloggiati_credenziali c
  join vault.decrypted_secrets p on p.id = c.password_secret
  join vault.decrypted_secrets k on k.id = c.wskey_secret
  where c.struttura_id = s
$$;

revoke all on function alloggiati_salva_credenziali(uuid, text, text, text) from public, anon, authenticated;
revoke all on function alloggiati_leggi_credenziali(uuid) from public, anon, authenticated;
grant execute on function alloggiati_salva_credenziali(uuid, text, text, text) to service_role;
grant execute on function alloggiati_leggi_credenziali(uuid) to service_role;
