// A hello for anyone who opens devtools (F15). Once per page load.
const message = document.querySelector<HTMLElement>('.site-footer')?.dataset.hello;
if (message) console.info(message);

export {};
