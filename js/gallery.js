(async () => {
  const gate = document.querySelector('[data-gallery-gate]');
  const form = gate.querySelector('form');
  const input = form.querySelector('input');
  const error = form.querySelector('[role=alert]');
  const button = form.querySelector('button');
  if (!gate.dataset.payload || !crypto.subtle) {
    input.disabled = button.disabled = true;
    error.textContent = gate.dataset.payload ? 'HTTPS 또는 localhost에서 열어 주세요.' : '갤러리 비밀번호가 아직 설정되지 않았습니다.';
    return;
  }
  const {salt, iterations, iv, data} = JSON.parse(gate.dataset.payload);
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const encode = s => new TextEncoder().encode(s);
  const cache = 'gallery.key.v2';
  const failures = 'gallery.fail.v2';
  let count = 0;
  try { count = Number(sessionStorage.getItem(failures)) || 0; } catch {}
  async function unlock(raw) {
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({
      name:'AES-GCM', iv:bytes(iv), additionalData:encode(gate.dataset.path)
    }, key, bytes(data));
    const {title,html} = JSON.parse(new TextDecoder().decode(plain));
    try {
      sessionStorage.setItem(cache, salt + ':' + btoa(String.fromCharCode(...raw)));
      sessionStorage.removeItem(failures);
    } catch {}
    document.title = title + ' | shaaaaallow dive';
    document.querySelector('main.page').innerHTML = html;
    document.dispatchEvent(new Event('gallery:ready'));
  }
  try {
    const saved = sessionStorage.getItem(cache);
    if (saved?.startsWith(salt + ':')) {
      await unlock(bytes(saved.split(':')[1]));
      return;
    }
  } catch {}
  input.focus();
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    error.textContent = '';
    try {
      const secret = await crypto.subtle.importKey('raw', encode(input.value), 'PBKDF2', false, ['deriveBits']);
      input.value = '';
      const raw = await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations,hash:'SHA-256'},secret,256);
      await unlock(new Uint8Array(raw));
    } catch {
      count++;
      try { sessionStorage.setItem(failures, String(count % 3)); } catch {}
      if (count >= 3) {
        error.textContent = '비밀번호를 3번 틀렸습니다. 메인 화면으로 이동합니다.';
        setTimeout(() => location.replace('/'), 900);
        return;
      }
      error.textContent = '비밀번호가 올바르지 않습니다.';
      button.disabled = false;
      input.focus();
    }
  });
})();