// Filters the staff cards that are already on the page.
import { fold } from '../search.ts';

const { t } = JSON.parse(document.querySelector('#data')!.textContent!);
const query = document.querySelector<HTMLInputElement>('#staff-query')!;
const department = document.querySelector<HTMLSelectElement>('#staff-dept')!;
const people = [...document.querySelectorAll<HTMLElement>('.people > li')];

function filter() {
  const wanted = fold(query.value.trim());
  let shown = 0;
  for (const person of people) {
    person.hidden = !fold(person.dataset.text!).includes(wanted) || (department.value !== '' && person.dataset.dept !== department.value);
    if (!person.hidden) shown++;
  }
  document.querySelector('#staff-count')!.textContent = `${t.shown}: ${shown}`;
}

query.addEventListener('input', filter);
department.addEventListener('change', filter);
query.form!.addEventListener('submit', (event) => event.preventDefault());
