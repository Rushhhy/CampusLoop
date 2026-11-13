import { api } from './api.js';

const form = document.getElementById('auth-form');
const message = document.getElementById('form-message');
const confirmPassword = document.getElementById('confirm-password');

// Only the registration form has a password confirmation field.
function checkPasswords() {
  if (confirmPassword) {
    confirmPassword.setCustomValidity(confirmPassword.value === form.elements.password.value ? '' : 'Passwords must match.');
  }
}
form.addEventListener('input', checkPasswords);
form.addEventListener('submit', async function (event) {
  // Send the form as JSON and display any error on the same page.
  event.preventDefault();
  checkPasswords();
  if (!form.reportValidity()) return;
  const button = form.querySelector('button');
  button.disabled = true;
  message.textContent = 'Please wait...';
  try {
    const data = { email: form.elements.email.value, password: form.elements.password.value };
    if (form.dataset.action === 'register') data.name = form.elements.name.value;
    await api('/api/' + form.dataset.action, 'POST', data);
    window.location.assign('/dashboard.html');
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
