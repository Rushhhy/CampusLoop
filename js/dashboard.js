import { api } from './api.js';

let contacts = [];
let editingId = null;
let deletingId = null;
const message = document.getElementById('dashboard-message');
const content = document.getElementById('dashboard-content');
const list = document.getElementById('contacts-list');
const search = document.getElementById('search');
const stageFilter = document.getElementById('stage-filter');
const dialog = document.getElementById('contact-dialog');
const form = document.getElementById('contact-form');
const deleteDialog = document.getElementById('delete-dialog');
const fields = ['name', 'organization', 'email', 'metAt', 'stage', 'nextActionDate', 'notes'];

function handleError(error, target = message) {
  if (error.status === 401) { window.location.assign('/login.html'); return; }
  target.textContent = error.message;
}
function addText(parent, tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text; // User input is text, never interpreted as HTML.
  if (className) element.className = className;
  parent.appendChild(element);
  return element;
}
function openContact(contact) {
  editingId = contact ? contact.id : null;
  form.reset();
  document.getElementById('dialog-title').textContent = contact ? 'Edit contact' : 'Add a contact';
  document.getElementById('contact-message').textContent = '';
  if (contact) fields.forEach(function (field) { form.elements[field].value = contact[field]; });
  dialog.showModal();
}
function renderContacts() {
  const query = search.value.trim().toLowerCase();
  const matches = contacts.filter(function (contact) {
    const searchable = (contact.name + ' ' + contact.organization + ' ' + contact.notes).toLowerCase();
    return searchable.includes(query) && (!stageFilter.value || contact.stage === stageFilter.value);
  });
  list.replaceChildren();
  document.getElementById('contact-count').textContent = matches.length + ' of ' + contacts.length + ' contacts';
  const empty = document.getElementById('no-contacts');
  empty.hidden = matches.length !== 0;
  empty.textContent = contacts.length ? 'No matching contacts. Try another search or stage.' : 'Your network starts here. Add your first contact.';

  matches.forEach(function (contact) {
    const card = document.createElement('article');
    card.className = 'saved-contact';
    addText(card, 'p', contact.stage, 'saved-stage');
    addText(card, 'h2', contact.name);
    if (contact.organization) addText(card, 'p', contact.organization, 'contact-organization');
    if (contact.email) addText(card, 'p', 'Email: ' + contact.email);
    if (contact.metAt) addText(card, 'p', 'Met: ' + contact.metAt);
    if (contact.notes) addText(card, 'p', contact.notes, 'contact-notes');
    // Display the stored calendar date directly to avoid timezone shifts.
    if (contact.nextActionDate) addText(card, 'p', 'Next follow-up: ' + contact.nextActionDate, 'follow-up');
    const actions = document.createElement('div');
    actions.className = 'form-actions';
    const edit = addText(actions, 'button', 'Edit', 'secondary-button');
    edit.type = 'button'; edit.id = 'edit-' + contact.id;
    edit.setAttribute('aria-label', 'Edit ' + contact.name);
    edit.addEventListener('click', function () { openContact(contact); });
    const remove = addText(actions, 'button', 'Delete', 'text-danger');
    remove.type = 'button'; remove.setAttribute('aria-label', 'Delete ' + contact.name);
    remove.addEventListener('click', function () {
      deletingId = contact.id;
      document.getElementById('delete-description').textContent = 'This will permanently remove ' + contact.name + ' from your contacts.';
      document.getElementById('delete-message').textContent = '';
      deleteDialog.showModal();
      document.getElementById('cancel-delete').focus();
    });
    card.appendChild(actions);
    list.appendChild(card);
  });
}

search.addEventListener('input', renderContacts);
stageFilter.addEventListener('change', renderContacts);
document.getElementById('add-contact').addEventListener('click', function () { openContact(null); });
document.getElementById('cancel-contact').addEventListener('click', function () { dialog.close(); });
document.getElementById('cancel-delete').addEventListener('click', function () { deleteDialog.close(); });

form.addEventListener('submit', async function (event) {
  event.preventDefault();
  const button = document.getElementById('save-contact');
  button.disabled = true;
  const data = {};
  fields.forEach(function (field) { data[field] = form.elements[field].value; });
  try {
    const saved = await api(editingId ? '/api/contacts/' + editingId : '/api/contacts', editingId ? 'PUT' : 'POST', data);
    if (editingId) contacts = contacts.map(function (contact) { return contact.id === editingId ? saved : contact; });
    else contacts.push(saved);
    dialog.close();
    renderContacts();
    message.textContent = saved.name + ' saved.';
    (document.getElementById('edit-' + saved.id) || document.getElementById('add-contact')).focus();
  } catch (error) { handleError(error, document.getElementById('contact-message')); }
  finally { button.disabled = false; }
});

document.getElementById('confirm-delete').addEventListener('click', async function () {
  const button = document.getElementById('confirm-delete');
  button.disabled = true;
  try {
    await api('/api/contacts/' + deletingId, 'DELETE');
    contacts = contacts.filter(function (contact) { return contact.id !== deletingId; });
    deleteDialog.close(); renderContacts();
    message.textContent = 'Contact deleted.';
    document.getElementById('add-contact').focus();
  } catch (error) { handleError(error, document.getElementById('delete-message')); }
  finally { button.disabled = false; }
});

document.getElementById('logout').addEventListener('click', async function () {
  try { await api('/api/logout', 'POST'); window.location.assign('/login.html'); }
  catch (error) { handleError(error); }
});

async function loadDashboard() {
  try {
    const user = await api('/api/me');
    contacts = await api('/api/contacts');
    document.getElementById('greeting').textContent = 'Welcome, ' + user.name + '.';
    content.hidden = false;
    message.textContent = '';
    renderContacts();
  } catch (error) { handleError(error); }
}
// Recheck authentication when the browser restores a page from its back/forward cache.
window.addEventListener('pageshow', function (event) {
  if (event.persisted) { content.hidden = true; loadDashboard(); }
});
loadDashboard();
