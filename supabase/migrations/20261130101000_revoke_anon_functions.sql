-- Le funzioni SECURITY DEFINER servono solo a utenti che hanno fatto il login:
-- tolgono l'esecuzione a chi non è autenticato.
revoke execute on function is_membro(uuid, ruolo_membro[]) from public, anon;
revoke execute on function crea_struttura(text) from public, anon;
revoke execute on function alloggiati_credenziali_stato(uuid) from public, anon;
grant execute on function is_membro(uuid, ruolo_membro[]) to authenticated;
grant execute on function crea_struttura(text) to authenticated;
grant execute on function alloggiati_credenziali_stato(uuid) to authenticated;
