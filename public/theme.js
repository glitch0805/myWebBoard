// 저장된 테마 불러오기
if (localStorage.getItem('theme') === 'dark') {
    document.documentElement.classList.add('dark');
}

document.addEventListener('DOMContentLoaded', () => {
    const button = document.createElement('button');

    button.id = 'theme-toggle';
    button.type = 'button';

    function updateButton() {
        const dark = document.documentElement.classList.contains('dark');

        button.textContent = dark
            ? '☀ 라이트 모드'
            : '☾ 다크 모드';
    }

    button.addEventListener('click', () => {
        const dark = document.documentElement.classList.toggle('dark');

        localStorage.setItem('theme', dark ? 'dark' : 'light');

        updateButton();
    });

    document.body.appendChild(button);
    updateButton();
});