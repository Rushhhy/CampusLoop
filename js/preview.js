// This public demo uses fictional data in memory, not real user records.
const stages = ['New', 'Contacted', 'Replied', 'Follow-up Due', 'Closed'];
const contacts = [
  { id: 1, name: 'Maya Chen', organization: 'Northstar Studio', stage: 'New' },
  { id: 2, name: 'Alex Rivera', organization: 'Campus Robotics Club', stage: 'Contacted' },
  { id: 3, name: 'Sam Patel', organization: 'Maple Research Lab', stage: 'Replied' },
  { id: 4, name: 'Jordan Brooks', organization: 'Student Design Society', stage: 'Follow-up Due' }
];

const searchInput = document.getElementById('contact-search');
const board = document.getElementById('contact-board');
const resultCount = document.getElementById('result-count');
const emptyMessage = document.getElementById('empty-message');

function createContactCard(contact) {
  const card = document.createElement('article');
  card.className = 'contact-card';

  const name = document.createElement('h4');
  name.textContent = contact.name;
  const organization = document.createElement('p');
  organization.textContent = contact.organization;

  const label = document.createElement('label');
  label.htmlFor = 'stage-' + contact.id;
  label.textContent = 'Move to stage';
  const select = document.createElement('select');
  select.id = 'stage-' + contact.id;
  select.setAttribute('aria-label', 'Stage for ' + contact.name);

  stages.forEach(function (stage) {
    const option = document.createElement('option');
    option.value = stage;
    option.textContent = stage;
    option.selected = stage === contact.stage;
    select.appendChild(option);
  });

  select.addEventListener('change', function () {
    contact.stage = select.value;
    renderBoard();
    // Rendering replaces the card, so return keyboard focus to its new select.
    document.getElementById('stage-' + contact.id).focus();
    resultCount.textContent = contact.name + ' moved to ' + contact.stage + '.';
  });

  card.append(name, organization, label, select);
  return card;
}

function renderBoard() {
  const query = searchInput.value.trim().toLowerCase();
  const matches = contacts.filter(function (contact) {
    return (contact.name + ' ' + contact.organization).toLowerCase().includes(query);
  });
  board.replaceChildren();

  stages.forEach(function (stage) {
    const column = document.createElement('section');
    column.className = 'board-column';
    const heading = document.createElement('h3');
    heading.className = 'column-title';
    const stageContacts = matches.filter(function (contact) {
      return contact.stage === stage;
    });
    heading.textContent = stage;
    const count = document.createElement('span');
    count.textContent = stageContacts.length;
    heading.appendChild(count);
    column.appendChild(heading);

    stageContacts.forEach(function (contact) {
      column.appendChild(createContactCard(contact));
    });
    if (stageContacts.length === 0) {
      const message = document.createElement('p');
      message.className = 'column-empty';
      message.textContent = 'No contacts';
      column.appendChild(message);
    }
    board.appendChild(column);
  });

  resultCount.textContent = matches.length + ' of ' + contacts.length + ' contacts';
  emptyMessage.hidden = matches.length !== 0;
}

searchInput.addEventListener('input', renderBoard);
renderBoard();
