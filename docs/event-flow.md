# Event Flow

`dataset.ingested -> dataset.parsed -> dataset.quality.checked -> dataset.normalized -> dataset.profiled -> recipe.executed -> notebook.executed -> dataset.published`.

Failures publish `job.failed`; notifications publish `notification.created`.
