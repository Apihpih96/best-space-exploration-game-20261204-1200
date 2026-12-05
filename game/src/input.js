// Voidfarer - Input Handling
// Keyboard and mouse state management

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.touch = { x: 0, y: 0, active: false };

    this._bindEvents();
  }

  _bindEvents() {
    // Keyboard
    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => this._onKeyUp(e));

    // Mouse
    this.canvas.addEventListener('mousemove', (e) => this._onMouseMove(e));
    this.canvas.addEventListener('mousedown', (e) => this._onMouseDown(e));
    this.canvas.addEventListener('mouseup', (e) => this._onMouseUp(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch (for completeness, though game is keyboard/mouse)
    this.canvas.addEventListener('touchstart', (e) => this._onTouchStart(e), { passive: false });
    this.canvas.addEventListener('touchmove', (e) => this._onTouchMove(e), { passive: false });
    this.canvas.addEventListener('touchend', (e) => this._onTouchEnd(e));

    // Prevent default game keys from scrolling
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  _onKeyDown(e) {
    if (!this.keys.has(e.code)) {
      this.keysPressed.add(e.code);
    }
    this.keys.add(e.code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
    this.keysReleased.add(e.code);
  }

  _onMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = e.clientX - rect.left;
    this.mouse.y = e.clientY - rect.top;
  }

  _onMouseDown(e) {
    if (e.button === 0) {
      this.mouse.down = true;
      this.mouse.clicked = true;
    }
  }

  _onMouseUp(e) {
    if (e.button === 0) {
      this.mouse.down = false;
    }
  }

  _onTouchStart(e) {
    e.preventDefault();
    if (e.touches.length > 0) {
      const rect = this.canvas.getBoundingClientRect();
      this.touch.x = e.touches[0].clientX - rect.left;
      this.touch.y = e.touches[0].clientY - rect.top;
      this.touch.active = true;
    }
  }

  _onTouchMove(e) {
    e.preventDefault();
    if (e.touches.length > 0) {
      const rect = this.canvas.getBoundingClientRect();
      this.touch.x = e.touches[0].clientX - rect.left;
      this.touch.y = e.touches[0].clientY - rect.top;
    }
  }

  _onTouchEnd(e) {
    e.preventDefault();
    this.touch.active = false;
  }

  // Call once per frame to clear transient states
  update() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouse.clicked = false;
  }

  // Key queries
  isDown(code) { return this.keys.has(code); }
  wasPressed(code) { return this.keysPressed.has(code); }
  wasReleased(code) { return this.keysReleased.has(code); }

  // Movement helpers
  getThrust() {
    return this.isDown('ArrowUp') || this.isDown('KeyW') || this.isDown('Keyw');
  }

  getReverse() {
    return this.isDown('ArrowDown') || this.isDown('KeyS') || this.isDown('Keys');
  }

  getTurnLeft() {
    return this.isDown('ArrowLeft') || this.isDown('KeyA') || this.isDown('Keya');
  }

  getTurnRight() {
    return this.isDown('ArrowRight') || this.isDown('KeyD') || this.isDown('Keyd');
  }

  getScan() {
    return this.wasPressed('Space') || this.wasPressed('KeyE') || this.wasPressed('Keye');
  }

  getPause() {
    return this.wasPressed('Escape') || this.wasPressed('KeyP') || this.wasPressed('Keyp');
  }

  getConfirm() {
    return this.wasPressed('Enter') || this.wasPressed('Space') || this.mouse.clicked;
  }

  // Mouse queries
  getMousePos() {
    return { x: this.mouse.x, y: this.mouse.y };
  }

  isMouseDown() {
    return this.mouse.down;
  }

  wasMouseClicked() {
    return this.mouse.clicked;
  }
}