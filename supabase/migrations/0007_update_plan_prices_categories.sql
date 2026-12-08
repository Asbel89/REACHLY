-- Update plan catalog prices + job category limits. Keep applications counts unchanged.

update public.plans
set price_eur = 20,
    max_job_categories = 2
where id = 'starter';
]
update public.plans
set price_eur = 30
where id = 'premium';

update public.plans
set price_eur = 45,
    max_job_categories = 10
where id = 'premium_plus';
