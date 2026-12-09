// 기능 : 키보드 · 마우스 — 누르고 있는 키, 이번 프레임에 눌린 키, 마우스 위치 · 버튼
export function createInput(target = window)
{
    const down = new Set();
    const pressed = new Set();
    const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, left: false, right: false, clicked: false };

    target.addEventListener('keydown', (e) =>
    {
        if (down.has(e.code) === false)
        {
            pressed.add(e.code);
        }
        down.add(e.code);
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) === true)
        {
            e.preventDefault();
        }
    });
    target.addEventListener('keyup', (e) => down.delete(e.code));
    window.addEventListener('blur', () => { down.clear(); mouse.left = false; mouse.right = false; });
    window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
    window.addEventListener('mousedown', (e) =>
    {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        if (e.button === 0) { mouse.left = true; mouse.clicked = true; }
        if (e.button === 2) { mouse.right = true; }
    });
    window.addEventListener('mouseup', (e) =>
    {
        if (e.button === 0) { mouse.left = false; }
        if (e.button === 2) { mouse.right = false; }
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    return {
        mouse,
        isDown: (code) => down.has(code),
        wasPressed: (code) => pressed.has(code),
        // WASD · 방향키 → { x, z } (화면 위쪽 = -z)
        axis()
        {
            const x = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
            const z = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0);
            const len = Math.hypot(x, z) || 1;
            return { x: x / len, z: z / len };
        },
        // 프레임 끝에 부른다
        endFrame()
        {
            pressed.clear();
            mouse.clicked = false;
        },
    };
}
