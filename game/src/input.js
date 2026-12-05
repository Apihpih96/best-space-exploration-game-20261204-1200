// Input handling for keyboard and mouse
import { CONFIG } from './config.js';

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.touch = { x: 0, y: 0, active: false };

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('mousemove', (e) => this.onMouseMove(e));
    window.addEventListener('mousedown', (e) => this.onMouseDown(e));
    window.addEventListener('mouseup', (e) => this.onMouseUp(e));
    window.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
    window.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
    window.addEventListener('touchend', (e) => this.onTouchEnd(e));
    window.addEventListener('blur', () => this.clear());
  }

  onKeyDown(e) {
    const code = e.code;
    if (!this.keys.has(code)) {
      this.keysPressed.add(code);
    }
    this.keys.add(code);
    // Prevent default for game keys
    if (this.isGameKey(code)) {
      e.preventDefault();
    }
  }

  onKeyUp(e) {
    const code = e.code;
    this.keys.delete(code);
    this.keysReleased.add(code);
  }

  onMouseMove(e) {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
  }

  onMouseDown(e) {
    this.mouse.down = true;
    this.mouse.clicked = true;
  }

  onMouseUp(e) {
    this.mouse.down = false;
  }

  onTouchStart(e) {
    if (e.touches.length > 0) {
      this.touch.active = true;
      this.touch.x = e.touches[0].clientX;
      this.touch.y = e.touches[0].clientY;
      e.preventDefault();
    }
  }

  onTouchMove(e) {
    if (e.touches.length > 0) {
      this.touch.x = e.touches[0].clientX;
      this.touch.y = e.touches[0].clientY;
      e.preventDefault();
    }
  }

  onTouchEnd(e) {
    this.touch.active = false;
  }

  isGameKey(code) {
    for (const keyList of Object.values(CONFIG.KEYS)) {
      if (keyList.includes(code)) return true;
    }
    return false;
  }

  // Check if a key is currently held
  isDown(keyCode) {
    return this.keys.has(keyCode);
  }

  // Check if a key was just pressed this frame
  wasPressed(keyCode) {
    return this.keysPressed.has(keyCode);
  }

  // Check if a key was just released this frame
  wasReleased(keyCode) {
    return this.keysReleased.has(keyCode);
  }

  // Check if any key in a key group is down
  isGroupDown(groupName) {
    const group = CONFIG.KEYS[groupName];
    if (!group) return false;
    return group.some(k => this.keys.has(k));
  }

  // Check if any key in a key group was just pressed
  wasGroupPressed(groupName) {
    const group = CONFIG.KEYS[groupName];
    if (!group) return false;
    return group.some(k => this.keysPressed.has(k));
  }

  // Get mouse position relative to canvas
  getMousePos(canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: this.mouse.x - rect.left,
      y: this.mouse.y - rect.top
    };
  }

  // Get touch position relative to canvas
  getTouchPos(canvas) {
    if (!this.touch.active) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: this.touch.x - rect.left,
      y: this.touch.y - rect.top
    };
  }

  // Clear frame-specific state
  clear() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouse.clicked = false;
  }

  // Clear all state
  reset() {
    this.keys.clear();
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.touch = { x: 0, y: 0, active: false };
  }
}