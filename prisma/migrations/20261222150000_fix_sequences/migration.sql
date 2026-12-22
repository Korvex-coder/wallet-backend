SELECT setval(
    'users_id_seq',
    (SELECT MAX(id) FROM users),
    true
);

SELECT setval(
    'accounts_id_seq',
    (SELECT MAX(id) FROM accounts),
    true
);

SELECT setval(
    'transactions_id_seq',
    (SELECT MAX(id) FROM transactions),
    true
);