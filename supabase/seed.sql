insert into axis_private.sample_template values(true,'{"key":"demo.clients.forma"}','{"key":"demo.projects.catalog"}','{"key":"demo.entries.delivery"}')
on conflict(singleton) do nothing;
