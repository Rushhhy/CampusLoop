// These sample contacts live in this page. Reloading restores the examples.
const stages = ['New', 'Contacted', 'Replied', 'Follow-up Due', 'Closed'];
const contacts = [
  { name: 'Maya Chen', organization: 'Northstar Studio', stage: 'New' },
  { name: 'Alex Rivera', organization: 'Campus Robotics Club', stage: 'Contacted' },
  { name: 'Sam Patel', organization: 'Maple Research Lab', stage: 'Replied' },
  { name: 'Jordan Brooks', organization: 'Student Design Society', stage: 'Follow-up Due' }
];

const search = document.getElementById('contact-search');
const board = document.getElementById('contact-board');
const resultCount = document.getElementById('result-count');
const emptyMessage = document.getElementById('empty-message');

function createCard(contact) {
  const card = document.createElement('article');
  const name = document.createElement('h3');
  name.textContent = contact.name;
  const organization = document.createElement('p');
  organization.textContent = contact.organization;

  const label = document.createElement('label');
  label.textContent = 'Stage for ' + contact.name;
  const select = document.createElement('select');

  for (const stage of stages) {
    const option = document.createElement('option');
    option.textContent = stage;
    select.appendChild(option);
  }
  select.value = contact.stage;

  // Save the selection in the sample contact so it survives a search.
  select.addEventListener('change', function () {
    contact.stage = select.value;
  });

  label.appendChild(select);
  card.append(name, organization, label);
  return card;
}

function renderContacts() {
  const query = search.value.trim().toLowerCase();
  const matches = contacts.filter(function (contact) {
    const text = contact.name + ' ' + contact.organization;
    return text.toLowerCase().includes(query);
  });

  // Replace the displayed cards each time the search changes.
  board.replaceChildren();
  for (const contact of matches) {
    board.appendChild(createCard(contact));
  }
  resultCount.textContent = matches.length + ' of ' + contacts.length + ' contacts';
  emptyMessage.hidden = matches.length > 0;
}

search.addEventListener('input', renderContacts);
renderContacts();
