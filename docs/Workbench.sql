USE expense_sharing;
SHOW TABLES;
SELECT m.id, m.name, m.email, m.admin, COALESCE(r.currency,'INR') AS currency,
       COALESCE(r.zone,'Asia/Kolkata') AS time_zone
FROM member m LEFT JOIN member_region r ON m.id=r.member_id ORDER BY m.name;
SELECT kind, COUNT(*) AS records FROM item GROUP BY kind;
SELECT a.owner_id, a.label AS account_name, a.amount AS opening_balance,
       a.amount + COALESCE(SUM(CASE WHEN t.kind='Expense' THEN -t.amount ELSE t.amount END),0) AS current_balance
FROM item a LEFT JOIN item t ON t.account=a.id AND t.owner_id=a.owner_id
  AND t.kind IN ('Income','Expense') AND t.date <= CURDATE()
WHERE a.kind='Account' GROUP BY a.owner_id, a.id, a.label, a.amount;
SELECT t.date, t.kind, t.label, t.category, a.label AS account_name, t.amount
FROM item t JOIN item a ON a.id=t.account AND a.owner_id=t.owner_id
WHERE t.kind IN ('Income','Expense') ORDER BY t.date DESC;
SELECT owner_id, kind, label, amount, saved, date, cadence
FROM item WHERE kind IN ('Goal','Budget','Reminder') ORDER BY date;

SELECT g.title, g.currency, p.nickname, p.member_id IS NOT NULL AS joined
FROM sharing_group g JOIN group_person p ON p.group_id=g.id ORDER BY g.title,p.joined_order;

SELECT g.title, e.spent_on, e.body AS bill, payer.nickname AS paid_by,
       person.nickname AS participant, s.cents/100 AS share_amount, g.currency, e.status
FROM group_event e JOIN sharing_group g ON g.id=e.group_id
JOIN group_share s ON s.event_id=e.id JOIN group_person person ON person.id=s.person_id
JOIN group_person payer ON payer.id=e.sender ORDER BY e.sequence_no DESC;
