-- L'app può correggere o annullare la segnalazione di un invio fatto a mano
-- (modo 'file'). Gli invii dal servizio restano intoccabili dall'app.
create policy "titolare e reception correggono invii da file" on alloggiati_invii
  for update to authenticated
  using (is_membro(struttura_id, '{titolare,reception}') and modo = 'file')
  with check (is_membro(struttura_id, '{titolare,reception}') and modo = 'file');
create policy "titolare e reception annullano invii da file" on alloggiati_invii
  for delete to authenticated
  using (is_membro(struttura_id, '{titolare,reception}') and modo = 'file');
