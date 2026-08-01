const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const formatDate = value => value ? new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'}).format(new Date(`${value}T12:00:00`)) : 'Date not listed';

let currentPage = 1;
const pageSize = 40;

async function loadJobs({ append = false } = {}) {
  if (!append) currentPage = 1;
  const params = new URLSearchParams();
  for (const id of ['q','county','schoolType','category']) if ($( `#${id}`).value) params.set(id, $(`#${id}`).value);
  params.set('page', currentPage); params.set('pageSize', pageSize);
  const response = await fetch(`/api/jobs?${params}`); const data = await response.json();
  $('#resultCount').textContent = `${data.total} ${data.total === 1 ? 'position' : 'positions'}`;
  const cards = data.items.map(job => `
    <article class="job-card">
      <div><span class="pill">${escapeHtml(job.category)}</span><h3>${escapeHtml(job.title)}</h3><p>${escapeHtml(job.organization)}</p>
      <p class="meta"><span>⌖ ${escapeHtml(job.location)}</span><span>◷ ${escapeHtml(job.employmentType)}</span><span>Posted ${formatDate(job.postedAt)}</span>${job.salary !== 'Not listed' ? `<span>${escapeHtml(job.salary)}</span>` : ''}</p></div>
      <a href="${job.url === '#' ? '#' : escapeHtml(job.url)}" ${job.url === '#' ? 'aria-disabled="true"' : 'target="_blank" rel="noopener"'} aria-label="View ${escapeHtml(job.title)}">→</a>
    </article>`).join('');
  if (append) $('#jobList').insertAdjacentHTML('beforeend', cards);
  else $('#jobList').innerHTML = cards || '<div class="empty">No matching jobs. Try clearing a filter.</div>';
  $('#loadMore').hidden = currentPage * pageSize >= data.total;
}

$('#searchForm').addEventListener('submit', event => { event.preventDefault(); loadJobs(); location.hash = 'jobs'; });
for (const id of ['schoolType','category']) $(`#${id}`).addEventListener('change', loadJobs);
$('#clearFilters').addEventListener('click', () => { for (const id of ['q','county','schoolType','category']) $(`#${id}`).value=''; loadJobs(); });
$('#loadMore').addEventListener('click', () => { currentPage += 1; loadJobs({ append: true }); });

Promise.all([fetch('/api/stats').then(r=>r.json()), loadJobs()]).then(([stats]) => {
  $('#sourceTotal').textContent = stats.sources ?? 0; $('#sourceVerified').textContent = stats.verifiedSources ?? 0; $('#sourceIndexed').textContent = stats.indexedSources ?? 0;
  $('#demoNotice').hidden = !stats.demoMode;
}).catch(() => { $('#jobList').innerHTML='<div class="empty">The index is temporarily unavailable.</div>'; });
