-- Répare les échanges marqués expédiés lors de la génération de bordereau (bug label = shipped)

UPDATE exchanges e
SET
  status = 'awaiting_shipment',
  shipped_at = NULL,
  tracking_number = NULL,
  initiator_shipped_at = NULL,
  recipient_shipped_at = NULL,
  updated_at = NOW()
WHERE EXISTS (
  SELECT 1 FROM exchange_shipments es
  WHERE es.exchange_id = e.id
    AND es.status = 'label_created'
)
AND NOT EXISTS (
  SELECT 1 FROM exchange_shipments es
  WHERE es.exchange_id = e.id
    AND es.status = 'shipped'
);
