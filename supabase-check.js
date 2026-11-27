const endpoint = 'https://bdoknayhprgnelogpydt.supabase.co/functions/v1/'
const button = document.querySelector('#check')
const result = document.querySelector('#result')

async function post(path, body, contentType) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(endpoint + path, {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body,
      signal: controller.signal,
    })
    return { status: response.status, data: await response.json() }
  } finally {
    clearTimeout(timeout)
  }
}

button.addEventListener('click', async () => {
  button.disabled = true
  result.textContent = 'Проверяем соединение…'
  try {
    const [login, storage] = await Promise.all([
      post('journal/login', JSON.stringify({
        login: 'qa-' + crypto.randomUUID(),
        password: 'test-only',
      }), 'application/json'),
      post('journal-check', 'check', 'text/plain'),
    ])
    if (login.status !== 401 || login.data.error !== 'Неверные данные для входа.' || !storage.data.ok) {
      result.textContent = 'Сервер ответил, но проверка входа или хранилища не прошла.'
      return
    }
    result.textContent = 'Готово. Запрос на вход и проверка закрытого хранилища прошли.'
  } catch {
    result.textContent = 'Не удалось связаться с Supabase. Попробуйте ещё раз.'
  } finally {
    button.disabled = false
  }
})
