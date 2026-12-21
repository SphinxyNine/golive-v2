// Keep the form's selects as the source for options, resets and submitted values.
export function initProjectPicker(dialog: HTMLDialogElement) {
  const picker = dialog.querySelector<HTMLDialogElement>('.project-picker')!;
  const title = picker.querySelector('h3')!;
  const list = picker.querySelector<HTMLElement>('.picker-options')!;
  let anchor: HTMLButtonElement | undefined;

  function showOption(button: HTMLButtonElement, text: string) {
    const [name, price] = text.split(' · ');
    button.textContent = name;
    if (price) {
      const amount = document.createElement('small');
      amount.textContent = price;
      button.append(amount);
    }
  }

  function position() {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const above = rect.top > innerHeight - rect.bottom;
    const room = above ? rect.top : innerHeight - rect.bottom;
    picker.style.setProperty('--picker-left', rect.left + 'px');
    picker.style.setProperty('--picker-width', rect.width + 'px');
    picker.style.setProperty('--picker-room', (room - 20) + 'px');
    picker.style.setProperty('--picker-inset', above
      ? `auto auto ${innerHeight - rect.top + 6}px var(--picker-left)`
      : `${rect.bottom + 6}px auto auto var(--picker-left)`);
  }

  function open(select: HTMLSelectElement, trigger: HTMLButtonElement, label: string) {
    anchor = trigger;
    title.textContent = label;
    list.replaceChildren();
    for (const option of select.options) {
      const group = option.parentElement;
      if (group instanceof HTMLOptGroupElement && option === group.firstElementChild) {
        const heading = document.createElement('h4');
        heading.textContent = group.label;
        list.append(heading);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(option.selected));
      showOption(button, option.text);
      button.onclick = () => {
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        picker.close();
      };
      list.append(button);
    }
    position();
    trigger.setAttribute('aria-expanded', 'true');
    picker.showModal();
    const current = list.querySelector<HTMLButtonElement>('[aria-pressed=true]')!;
    current.focus({ preventScroll: true });
    current.scrollIntoView({ block: 'nearest' });
  }

  picker.querySelector('button')!.onclick = () => picker.close();
  picker.onclick = event => { if (event.target === picker) picker.close(); };
  picker.onclose = () => {
    anchor?.setAttribute('aria-expanded', 'false');
    anchor?.focus({ preventScroll: true });
    anchor?.scrollIntoView({ block: 'nearest' });
    anchor = undefined;
  };
  window.addEventListener('resize', position);
  list.onkeydown = event => {
    const buttons = Array.from(list.querySelectorAll('button'));
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    const target: Record<string, number> = {
      ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: buttons.length - 1,
    };
    if (Object.hasOwn(target, event.key)) {
      event.preventDefault();
      buttons[target[event.key]]?.focus();
    }
  };

  const triggers = [...dialog.querySelectorAll('select')].map(select => {
    const labelId = select.getAttribute('aria-labelledby')!;
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'picker-trigger';
    trigger.id = select.name + '-trigger';
    trigger.setAttribute('aria-labelledby', labelId + ' ' + trigger.id);
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.onclick = () => open(select, trigger, document.getElementById(labelId)!.textContent!);
    select.hidden = true;
    select.after(trigger);
    const sync = () => {
      const changeLabel = select.dataset.changeLabel;
      if (select.value && changeLabel) trigger.textContent = changeLabel;
      else showOption(trigger, select.selectedOptions[0]?.text ?? 'Help me choose');
    };
    select.addEventListener('change', sync);
    return sync;
  });
  return () => triggers.forEach(sync => sync());
}
