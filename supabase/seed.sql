-- Dados iniciais do catálogo de presentes (Feed e Live)
insert into public.gifts (name, icon, tokens_cost, active)
select v.name, v.icon, v.tokens_cost, true
from (
  values
    ('Rosa', '🌹', 5),
    ('Beijo VIP', '💋', 10),
    ('Champagne', '🥂', 15),
    ('Fogo', '🔥', 25),
    ('Diamante', '💎', 50),
    ('Coroa VIP', '👑', 100)
) as v(name, icon, tokens_cost)
where not exists (
  select 1 from public.gifts g where g.name = v.name
);
