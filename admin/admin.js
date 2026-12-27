const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
let currentAdmin = null;
let pendingTotpSecret = '';
let twoFactorPrompt = false;

function notify(message, bad=false) {
  const el=$('#notice'); el.textContent=message; el.classList.toggle('bad',bad); el.classList.add('show');
  clearTimeout(notify.timer); notify.timer=setTimeout(()=>el.classList.remove('show'),4200);
}
async function api(path, options={}) {
  const headers={...(options.headers||{})};
  if(options.body && typeof options.body!=='string'){headers['content-type']='application/json';options.body=JSON.stringify(options.body)}
  const response=await fetch(path,{credentials:'same-origin',...options,headers});
  let data={}; try{data=await response.json()}catch{}
  if(!response.ok) throw new Error(data.error||`Request failed (${response.status})`);
  return data;
}
function showAuth(setup=false){
  $('#authView').classList.remove('hidden');$('#appView').classList.add('hidden');
  $('#loginForm').classList.toggle('hidden',setup);$('#setupForm').classList.toggle('hidden',!setup);
  $('#authTitle').textContent=setup?'Create your Super Admin account':'Admin sign in';
  $('#authDescription').textContent=setup?'Complete the one-time secure setup for Jadara.':'Sign in with your individual administrator account.';
}
function showApp(admin){
  currentAdmin=admin;$('#authView').classList.add('hidden');$('#appView').classList.remove('hidden');
  $('#adminName').textContent=admin.name;$('#adminRole').textContent=admin.role.replaceAll('_',' ');$('#avatar').textContent=(admin.name||'J').trim().charAt(0).toUpperCase();$('#welcomeName').textContent=admin.name.split(' ')[0];
  $('#today').textContent=new Intl.DateTimeFormat(undefined,{dateStyle:'full'}).format(new Date());
  $$('.admin-only').forEach(el=>el.classList.toggle('hidden',admin.role!=='super_admin'));
  $('#setup2faBtn').textContent=admin.twoFactorEnabled?'Two-factor authentication is enabled':'Set up two-factor authentication';
  $('#setup2faBtn').disabled=!!admin.twoFactorEnabled;$('#disable2faBtn').classList.toggle('hidden',!admin.twoFactorEnabled);
  $('#packageForm').classList.toggle('hidden',!['super_admin','manager'].includes(admin.role));
  $('#inviteForm').classList.toggle('hidden',admin.role!=='super_admin');
  $('#bookingForm').classList.toggle('hidden',!['super_admin','manager','staff'].includes(admin.role));
  $('#twoFactorStatus').textContent=admin.twoFactorEnabled?'Two-factor authentication is enabled for this account.':'Two-factor authentication is currently disabled.';
  loadSummary();
}
async function boot(){
  try{const me=await api('/api/auth/me');if(me.authenticated){showApp(me.admin);return}}catch{}
  try{const status=await api('/api/setup/status');showAuth(!!status.setupAvailable)}catch(e){showAuth(false);notify(e.message,true)}
}

$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  try{
    const result=await api('/api/auth/login',{method:'POST',body:{email:f.get('email'),password:f.get('password'),code:f.get('code')}});
    if(result.twoFactorRequired){$('#codeField').classList.remove('hidden');$('#codeField input').required=true;twoFactorPrompt=true;notify('Enter the six-digit code from your authenticator app.');return}
    showApp(result.admin);notify('Signed in successfully.');
  }catch(err){notify(err.message,true)}
});
$('#setupForm').addEventListener('submit',async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  try{const result=await api('/api/setup/bootstrap',{method:'POST',body:{name:f.get('name'),email:f.get('email'),bootstrapSecret:f.get('bootstrapSecret'),password:f.get('password')}});showApp(result.admin);notify('Super Admin account created. Save your login details securely.')}catch(err){notify(err.message,true)}
});
$('#logoutBtn').addEventListener('click',async()=>{try{await api('/api/auth/logout',{method:'POST',body:{}})}catch{}currentAdmin=null;showAuth(false);notify('You have signed out.')});

function switchPage(page){
  $$('.page').forEach(el=>el.classList.toggle('active',el.id===`page-${page}`));
  $$('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.page===page));
  const labels={overview:'Overview',inquiries:'Customer inquiries',bookings:'Booking requests',customers:'Customers',packages:'Travel packages',admins:'Administrator access',security:'Account security'};
  $('#pageTitle').textContent=labels[page]||'Overview';
  if(page==='inquiries')loadInquiries();if(page==='bookings')loadBookings();if(page==='customers')loadCustomers();if(page==='packages')loadPackages();if(page==='admins')loadAdministrators();
}
$('#mainNav').addEventListener('click',e=>{const button=e.target.closest('[data-page]');if(button)switchPage(button.dataset.page)});
$$('.refresh').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.load==='inquiries')loadInquiries();if(b.dataset.load==='bookings')loadBookings();if(b.dataset.load==='customers')loadCustomers()}));

async function loadSummary(){
  try{const d=await api('/api/admin/summary');$('#statInquiries').textContent=d.stats.inquiries;$('#statNew').textContent=d.stats.newInquiries;$('#statBookings').textContent=d.stats.bookings;$('#statCustomers').textContent=d.stats.customers;$('#statPackages').textContent=d.stats.packages;
    const list=$('#activityList');list.replaceChildren();if(!d.recentActivity.length){list.innerHTML='<p class="empty">No administrator activity recorded yet.</p>';return}
    d.recentActivity.forEach(item=>{const row=document.createElement('div');row.className='activity-item';const b=document.createElement('b');b.textContent=item.action.replaceAll('_',' ');const detail=document.createElement('div');detail.textContent=item.details||'';const small=document.createElement('small');small.textContent=new Date(item.created_at+'Z').toLocaleString();row.append(b,detail,small);list.append(row)})
  }catch(e){notify(e.message,true)}
}
function cell(text){const td=document.createElement('td');td.textContent=text??'—';return td}
function makeTable(headers,rows){const wrap=document.createElement('div');if(!rows.length){wrap.className='empty';wrap.textContent='No records found yet.';return wrap}const table=document.createElement('table');table.className='data-table';const thead=document.createElement('thead'),hr=document.createElement('tr');headers.forEach(h=>{const th=document.createElement('th');th.textContent=h;hr.append(th)});thead.append(hr);table.append(thead);const tbody=document.createElement('tbody');rows.forEach(r=>tbody.append(r));table.append(tbody);wrap.append(table);return wrap}
function statusSelect(value,options,change){const select=document.createElement('select');if(currentAdmin?.role==='read_only')select.disabled=true;options.forEach(v=>{const op=document.createElement('option');op.value=v;op.textContent=v.replaceAll('_',' ');select.append(op)});select.value=value;select.addEventListener('change',()=>change(select.value));return select}
async function loadInquiries(){const box=$('#inquiriesTable');box.textContent='Loading…';try{const d=await api('/api/admin/inquiries');const rows=d.inquiries.map(item=>{const tr=document.createElement('tr');[item.id,item.name,item.phone,item.service,item.message,item.created_at].forEach(v=>tr.append(cell(v)));const td=document.createElement('td');td.append(statusSelect(item.status,['new','in_progress','resolved','closed'],async status=>{try{await api(`/api/admin/inquiries/${item.id}`,{method:'PATCH',body:{status}});notify('Inquiry status updated.');loadSummary()}catch(e){notify(e.message,true)}}));tr.append(td);return tr});box.replaceChildren(makeTable(['ID','Customer','Phone','Service','Message','Received','Status'],rows))}catch(e){box.textContent=e.message;notify(e.message,true)}}
async function loadBookings(){const box=$('#bookingsTable');box.textContent='Loading…';try{const d=await api('/api/admin/bookings');const rows=d.bookings.map(item=>{const tr=document.createElement('tr');[item.id,item.reference_code,item.customer_id,item.service,item.travel_date,item.amount==null?'—':`${item.amount} ${item.currency||'SAR'}`].forEach(v=>tr.append(cell(v)));const td=document.createElement('td');td.append(statusSelect(item.status,['pending','confirmed','cancelled','completed'],async status=>{try{await api(`/api/admin/bookings/${item.id}`,{method:'PATCH',body:{status}});notify('Booking status updated.')}catch(e){notify(e.message,true)}}));tr.append(td);return tr});box.replaceChildren(makeTable(['ID','Reference','Customer ID','Service','Travel date','Amount','Status'],rows))}catch(e){box.textContent=e.message;notify(e.message,true)}}
async function loadCustomers(){const box=$('#customersTable');box.textContent='Loading…';try{const d=await api('/api/admin/customers');const rows=d.customers.map(item=>{const tr=document.createElement('tr');[item.id,item.name,item.email,item.phone,new Date(item.created_at+'Z').toLocaleDateString()].forEach(v=>tr.append(cell(v)));return tr});box.replaceChildren(makeTable(['ID','Name','Email','Phone','Added'],rows))}catch(e){box.textContent=e.message;notify(e.message,true)}}
async function loadPackages(){const box=$('#packagesTable');box.textContent='Loading…';try{const d=await api('/api/admin/packages');const rows=d.packages.map(item=>{const tr=document.createElement('tr');[item.id,item.title,item.destination,item.duration,item.price==null?'—':`${item.price} ${item.currency}`,item.is_published?'Published':'Draft'].forEach(v=>tr.append(cell(v)));const td=document.createElement('td');if(['super_admin','manager'].includes(currentAdmin.role)){const edit=document.createElement('button');edit.className='secondary';edit.textContent='Edit';edit.addEventListener('click',async()=>{const title=prompt('Package title',item.title);if(title===null)return;const destination=prompt('Destination',item.destination||'');const duration=prompt('Duration',item.duration||'');const price=prompt('Price in SAR',item.price??'');const description=prompt('Description',item.description||'');try{await api(`/api/admin/packages/${item.id}`,{method:'PATCH',body:{title,destination,duration,price,description,image_url:item.image_url||'',currency:item.currency||'SAR',is_published:!!item.is_published}});notify('Package updated.');loadPackages()}catch(e){notify(e.message,true)}});td.append(edit);const btn=document.createElement('button');btn.className='secondary';btn.style.marginLeft='6px';btn.textContent='Delete';btn.addEventListener('click',async()=>{if(!confirm(`Delete package “${item.title}”?`))return;try{await api(`/api/admin/packages/${item.id}`,{method:'DELETE'});notify('Package deleted.');loadPackages();loadSummary()}catch(e){notify(e.message,true)}});td.append(btn)}else td.textContent='View only';tr.append(td);return tr});box.replaceChildren(makeTable(['ID','Package','Destination','Duration','Price','Visibility','Action'],rows))}catch(e){box.textContent=e.message;notify(e.message,true)}}
$('#packageForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api('/api/admin/packages',{method:'POST',body:{title:f.get('title'),destination:f.get('destination'),duration:f.get('duration'),price:f.get('price'),image_url:f.get('image_url'),description:f.get('description'),is_published:f.get('is_published')==='on'}});e.currentTarget.reset();notify('Travel package saved.');loadPackages();loadSummary()}catch(err){notify(err.message,true)}});
$('#bookingForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const d=await api('/api/admin/bookings',{method:'POST',body:{customer_id:f.get('customer_id'),service:f.get('service'),travel_date:f.get('travel_date'),amount:f.get('amount'),notes:f.get('notes')}});e.currentTarget.reset();notify(`Booking request created: ${d.reference}`);loadBookings();loadSummary()}catch(err){notify(err.message,true)}});
$('#inviteForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const d=await api('/api/admin/invitations',{method:'POST',body:{email:f.get('email'),role:f.get('role')}});const box=$('#inviteResult');box.classList.remove('hidden');box.replaceChildren();const p=document.createElement('p');p.textContent='Share this private invitation link with the new administrator. It expires in 24 hours.';const a=document.createElement('a');a.href=d.inviteUrl;a.textContent=d.inviteUrl;a.target='_blank';a.rel='noopener';const copy=document.createElement('button');copy.className='secondary';copy.textContent='Copy invitation link';copy.addEventListener('click',async()=>{await navigator.clipboard.writeText(d.inviteUrl);notify('Invitation link copied.')});box.append(p,a,document.createElement('br'),copy);e.currentTarget.reset();notify('Invitation link created.')}catch(err){notify(err.message,true)}});
async function loadAdministrators(){try{const d=await api('/api/admin/administrators');const rows=d.administrators.map(item=>{const tr=document.createElement('tr');tr.append(cell(item.name),cell(item.email));const roleCell=document.createElement('td');if(item.id!==currentAdmin.id){const role=statusSelect(item.role,['super_admin','manager','staff','read_only'],async role=>{try{await api(`/api/admin/administrators/${item.id}`,{method:'PATCH',body:{role}});notify('Administrator role updated.')}catch(e){notify(e.message,true);loadAdministrators()}});roleCell.append(role)}else roleCell.textContent=item.role.replaceAll('_',' ')+' (you)';tr.append(roleCell,cell(item.is_active?'Active':'Disabled'),cell(item.two_factor_enabled?'Enabled':'Off'));const td=document.createElement('td');if(item.id!==currentAdmin.id){const btn=document.createElement('button');btn.className='secondary';btn.textContent=item.is_active?'Disable':'Enable';btn.addEventListener('click',async()=>{try{await api(`/api/admin/administrators/${item.id}`,{method:'PATCH',body:{is_active:!item.is_active}});notify('Administrator access updated.');loadAdministrators()}catch(e){notify(e.message,true)}});td.append(btn)}else td.textContent='Current account';tr.append(td);return tr});const table=makeTable(['Name','Email','Role','Status','2FA','Action'],rows);const old=$('#adminListTable');if(old)old.remove();table.id='adminListTable';$('#inviteForm').after(table)}catch(e){notify(e.message,true)}}
$('#setup2faBtn').addEventListener('click',async()=>{try{const d=await api('/api/admin/2fa/setup',{method:'POST',body:{}});pendingTotpSecret=d.secret;$('#totpSecret').textContent=d.secret;$('#twoFactorSetup').classList.remove('hidden');notify('Add the secret to your authenticator app, then verify a code.')}catch(e){notify(e.message,true)}});
$('#enable2faForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api('/api/admin/2fa/enable',{method:'POST',body:{secret:pendingTotpSecret,code:f.get('code')}});currentAdmin.twoFactorEnabled=true;showApp(currentAdmin);$('#twoFactorSetup').classList.add('hidden');notify('Two-factor authentication enabled.')}catch(err){notify(err.message,true)}});

boot();

$('#disable2faBtn').addEventListener('click',async()=>{const code=prompt('Enter the current six-digit authenticator code to disable 2FA:');if(!code)return;try{await api('/api/admin/2fa/disable',{method:'POST',body:{code}});currentAdmin.twoFactorEnabled=false;showApp(currentAdmin);notify('Two-factor authentication disabled.')}catch(e){notify(e.message,true)}});
