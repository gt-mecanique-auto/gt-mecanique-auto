-- Keep lookups efficient when an admin account is removed.
create index if not exists demandes_lu_par_idx
  on public.demandes (lu_par);
