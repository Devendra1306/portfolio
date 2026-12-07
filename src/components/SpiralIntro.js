import gsap from 'gsap';
import spaceAudio from '../utils/SpaceAudio.js';

class Vector2D {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }

    static random(min, max) {
        return min + Math.random() * (max - min);
    }
}

class Vector3D {
    constructor(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
    }

    static random(min, max) {
        return min + Math.random() * (max - min);
    }
}

class Star {
    constructor(cameraZ, cameraTravelDistance) {
        this.angle = Math.random() * Math.PI * 2;
        this.distance = 30 * Math.random() + 15;
        this.rotationDirection = Math.random() > 0.5 ? 1 : -1;
        this.expansionRate = 1.2 + Math.random() * 0.8;
        this.finalScale = 0.7 + Math.random() * 0.6;

        this.dx = this.distance * Math.cos(this.angle);
        this.dy = this.distance * Math.sin(this.angle);

        this.spiralLocation = (1 - Math.pow(1 - Math.random(), 3.0)) / 1.3;
        this.z = Vector2D.random(0.5 * cameraZ, cameraTravelDistance + cameraZ);

        const lerp = (start, end, t) => start * (1 - t) + end * t;
        this.z = lerp(this.z, cameraTravelDistance / 2, 0.3 * this.spiralLocation);
        this.strokeWeightFactor = Math.pow(Math.random(), 2.0);
    }

    render(p, controller) {
        const spiralPos = controller.spiralPath(this.spiralLocation);
        const q = p - this.spiralLocation;

        if (q > 0) {
            const displacementProgress = controller.constrain(4 * q, 0, 1);

            const linearEasing = displacementProgress;
            const elasticEasing = controller.easeOutElastic(displacementProgress);
            const powerEasing = Math.pow(displacementProgress, 2);

            let easing;
            if (displacementProgress < 0.3) {
                easing = controller.lerp(linearEasing, powerEasing, displacementProgress / 0.3);
            } else if (displacementProgress < 0.7) {
                const t = (displacementProgress - 0.3) / 0.4;
                easing = controller.lerp(powerEasing, elasticEasing, t);
            } else {
                easing = elasticEasing;
            }

            let screenX, screenY;

            if (displacementProgress < 0.3) {
                screenX = controller.lerp(spiralPos.x, spiralPos.x + this.dx * 0.3, easing / 0.3);
                screenY = controller.lerp(spiralPos.y, spiralPos.y + this.dy * 0.3, easing / 0.3);
            } else if (displacementProgress < 0.7) {
                const midProgress = (displacementProgress - 0.3) / 0.4;
                const curveStrength = Math.sin(midProgress * Math.PI) * this.rotationDirection * 1.5;

                const baseX = spiralPos.x + this.dx * 0.3;
                const baseY = spiralPos.y + this.dy * 0.3;
                const targetX = spiralPos.x + this.dx * 0.7;
                const targetY = spiralPos.y + this.dy * 0.7;

                const perpX = -this.dy * 0.4 * curveStrength;
                const perpY = this.dx * 0.4 * curveStrength;

                screenX = controller.lerp(baseX, targetX, midProgress) + perpX * midProgress;
                screenY = controller.lerp(baseY, targetY, midProgress) + perpY * midProgress;
            } else {
                const finalProgress = (displacementProgress - 0.7) / 0.3;

                const baseX = spiralPos.x + this.dx * 0.7;
                const baseY = spiralPos.y + this.dy * 0.7;

                const targetDistance = this.distance * this.expansionRate * 1.5;
                const spiralTurns = 1.2 * this.rotationDirection;
                const spiralAngle = this.angle + spiralTurns * finalProgress * Math.PI;

                const targetX = spiralPos.x + targetDistance * Math.cos(spiralAngle);
                const targetY = spiralPos.y + targetDistance * Math.sin(spiralAngle);

                screenX = controller.lerp(baseX, targetX, finalProgress);
                screenY = controller.lerp(baseY, targetY, finalProgress);
            }

            const vx = ((this.z - controller.cameraZ) * screenX) / controller.viewZoom;
            const vy = ((this.z - controller.cameraZ) * screenY) / controller.viewZoom;

            const position = new Vector3D(vx, vy, this.z);

            let sizeMultiplier = 1.0;
            if (displacementProgress < 0.6) {
                sizeMultiplier = 1.0 + displacementProgress * 0.2;
            } else {
                const t = (displacementProgress - 0.6) / 0.4;
                sizeMultiplier = 1.2 * (1.0 - t) + this.finalScale * t;
            }

            const dotSize = 8.5 * this.strokeWeightFactor * sizeMultiplier;
            controller.showProjectedDot(position, dotSize);
        }
    }
}

class AnimationController {
    constructor(canvas, ctx, dpr, width, height) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.dpr = dpr;
        this.width = width;
        this.height = height;
        this.time = 0;
        this.stars = [];

        this.changeEventTime = 0.32;
        this.cameraZ = -400;
        this.cameraTravelDistance = 3400;
        this.startDotYOffset = 28;
        this.viewZoom = 100;
        this.numberOfStars = 5000;
        this.trailLength = 80;

        this.timeline = gsap.timeline({ repeat: -1 });

        this.setupRandomGenerator();
        this.setupTimeline();
    }

    setupRandomGenerator() {
        const originalRandom = Math.random;
        const customRandom = () => {
            let seed = 1234;
            return () => {
                seed = (seed * 9301 + 49297) % 233280;
                return seed / 233280;
            };
        };

        Math.random = customRandom();
        this.createStars();
        Math.random = originalRandom;
    }

    createStars() {
        this.stars = [];
        for (let i = 0; i < this.numberOfStars; i++) {
            this.stars.push(new Star(this.cameraZ, this.cameraTravelDistance));
        }
    }

    setupTimeline() {
        this.timeline.to(this, {
            time: 1,
            duration: 15,
            repeat: -1,
            ease: 'none',
            onUpdate: () => this.render(),
        });
    }

    ease(p, g) {
        if (p < 0.5) {
            return 0.5 * Math.pow(2 * p, g);
        }
        return 1 - 0.5 * Math.pow(2 * (1 - p), g);
    }

    easeOutElastic(x) {
        const c4 = (2 * Math.PI) / 4.5;
        if (x <= 0) return 0;
        if (x >= 1) return 1;
        return Math.pow(2, -8 * x) * Math.sin((x * 8 - 0.75) * c4) + 1;
    }

    map(value, start1, stop1, start2, stop2) {
        return start2 + (stop2 - start2) * ((value - start1) / (stop1 - start1));
    }

    constrain(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    lerp(start, end, t) {
        return start * (1 - t) + end * t;
    }

    spiralPath(p) {
        p = this.constrain(1.2 * p, 0, 1);
        p = this.ease(p, 1.8);
        const numberOfSpiralTurns = 6;
        const theta = 2 * Math.PI * numberOfSpiralTurns * Math.sqrt(p);
        const r = 170 * Math.sqrt(p);

        return new Vector2D(
            r * Math.cos(theta),
            r * Math.sin(theta) + this.startDotYOffset
        );
    }

    rotate(v1, v2, p, orientation) {
        const middle = new Vector2D((v1.x + v2.x) / 2, (v1.y + v2.y) / 2);

        const dx = v1.x - middle.x;
        const dy = v1.y - middle.y;
        const angle = Math.atan2(dy, dx);
        const o = orientation ? -1 : 1;
        const r = Math.sqrt(dx * dx + dy * dy);

        const bounce = Math.sin(p * Math.PI) * 0.05 * (1 - p);

        return new Vector2D(
            middle.x + r * (1 + bounce) * Math.cos(angle + o * Math.PI * this.easeOutElastic(p)),
            middle.y + r * (1 + bounce) * Math.sin(angle + o * Math.PI * this.easeOutElastic(p))
        );
    }

    showProjectedDot(position, sizeFactor) {
        const t2 = this.constrain(this.map(this.time, this.changeEventTime, 1, 0, 1), 0, 1);
        const newCameraZ = this.cameraZ + this.ease(Math.pow(t2, 1.2), 1.8) * this.cameraTravelDistance;

        if (position.z > newCameraZ) {
            const dotDepthFromCamera = position.z - newCameraZ;
            const x = (this.viewZoom * position.x) / dotDepthFromCamera;
            const y = (this.viewZoom * position.y) / dotDepthFromCamera;
            const sw = (400 * sizeFactor) / dotDepthFromCamera;

            this.ctx.lineWidth = sw;
            this.ctx.beginPath();
            this.ctx.arc(x, y, 0.5, 0, Math.PI * 2);
            this.ctx.fill();
        }
    }

    drawStartDot() {
        if (this.time > this.changeEventTime) {
            const dy = (this.cameraZ * this.startDotYOffset) / this.viewZoom;
            const position = new Vector3D(0, dy, this.cameraTravelDistance);
            this.showProjectedDot(position, 2.5);
        }
    }

    render() {
        const ctx = this.ctx;
        if (!ctx) return;

        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.save();
        ctx.translate(this.width / 2, this.height / 2);

        const t1 = this.constrain(this.map(this.time, 0, this.changeEventTime + 0.25, 0, 1), 0, 1);
        const t2 = this.constrain(this.map(this.time, this.changeEventTime, 1, 0, 1), 0, 1);

        ctx.rotate(-Math.PI * this.ease(t2, 2.7));

        this.drawTrail(t1);

        ctx.fillStyle = 'white';
        for (const star of this.stars) {
            star.render(t1, this);
        }

        this.drawStartDot();

        ctx.restore();
    }

    drawTrail(t1) {
        for (let i = 0; i < this.trailLength; i++) {
            const f = this.map(i, 0, this.trailLength, 1.1, 0.1);
            const sw = (1.3 * (1 - t1) + 3.0 * Math.sin(Math.PI * t1)) * f;

            this.ctx.fillStyle = 'white';
            this.ctx.lineWidth = sw;

            const pathTime = t1 - 0.00015 * i;
            const position = this.spiralPath(pathTime);

            const basePos = position;
            const offset = new Vector2D(position.x + 5, position.y + 5);
            const rotated = this.rotate(
                basePos,
                offset,
                Math.sin(this.time * Math.PI * 2) * 0.5 + 0.5,
                i % 2 === 0
            );

            this.ctx.beginPath();
            this.ctx.arc(rotated.x, rotated.y, sw / 2, 0, Math.PI * 2);
            this.ctx.fill();
        }
    }

    resize(width, height, dpr) {
        this.width = width;
        this.height = height;
        this.dpr = dpr;
    }

    destroy() {
        this.timeline.kill();
    }
}

export default class SpiralIntro {
    constructor(scene, camera, renderer) {
        this.scene = scene;
        this.camera = camera;
        this.renderer = renderer;
        this.isOpen = false;
        this._controller = null;
        this._startTimer = null;

        this._buildDOM();
        this._initCanvas();
        this._onResize = this._handleResize.bind(this);
        window.addEventListener('resize', this._onResize);
    }

    _buildDOM() {
        // Inject pulse keyframe for the Enter button
        if (!document.getElementById('spiral-intro-styles')) {
            const style = document.createElement('style');
            style.id = 'spiral-intro-styles';
            style.textContent = `
                @keyframes spiral-pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }
                #spiral-enter-btn {
                    background: transparent;
                    border: none;
                    color: #ffffff;
                    font-family: 'Geist', 'Space Grotesk', sans-serif;
                    font-size: 1.5rem;
                    line-height: 2rem;
                    letter-spacing: 0.2em;
                    text-transform: uppercase;
                    font-weight: 200;
                    cursor: pointer;
                    padding: 0.75rem 1.5rem;
                    transition: letter-spacing 700ms ease, opacity 700ms ease;
                    animation: spiral-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
                    outline: none;
                }
                #spiral-enter-btn:hover {
                    letter-spacing: 0.3em;
                }
            `;
            document.head.appendChild(style);
        }

        this._overlay = document.createElement('div');
        this._overlay.id = 'enter-overlay';
        Object.assign(this._overlay.style, {
            position: 'fixed',
            inset: '0',
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            backgroundColor: '#000000',
            zIndex: '1000',
        });

        this._canvas = document.createElement('canvas');
        Object.assign(this._canvas.style, {
            position: 'absolute',
            inset: '0',
            width: '100%',
            height: '100%',
            display: 'block',
        });
        this._overlay.appendChild(this._canvas);

        this._btnWrap = document.createElement('div');
        Object.assign(this._btnWrap.style, {
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%) translateY(16px)',
            zIndex: '10',
            opacity: '0',
            transition: 'opacity 1500ms ease-out, transform 1500ms ease-out',
            pointerEvents: 'none',
        });

        this._btn = document.createElement('button');
        this._btn.id = 'spiral-enter-btn';
        this._btn.type = 'button';
        this._btn.textContent = 'Enter';
        this._btn.addEventListener('click', () => this.open());

        this._btnWrap.appendChild(this._btn);
        this._overlay.appendChild(this._btnWrap);
        document.body.appendChild(this._overlay);

        // Fade in the Enter button after 2 seconds
        this._startTimer = setTimeout(() => {
            if (!this._btnWrap || this.isOpen) return;
            this._btnWrap.style.opacity = '1';
            this._btnWrap.style.transform = 'translate(-50%, -50%) translateY(0)';
            this._btnWrap.style.pointerEvents = 'auto';
        }, 2000);
    }

    _initCanvas() {
        const ctx = this._canvas.getContext('2d');
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        const width = window.innerWidth;
        const height = window.innerHeight;

        this._canvas.width = width * dpr;
        this._canvas.height = height * dpr;
        this._canvas.style.width = `${width}px`;
        this._canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        this._controller = new AnimationController(this._canvas, ctx, dpr, width, height);
    }

    _handleResize() {
        if (!this._canvas || !this._controller || this.isOpen) return;
        const ctx = this._canvas.getContext('2d');
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        const width = window.innerWidth;
        const height = window.innerHeight;

        this._canvas.width = width * dpr;
        this._canvas.height = height * dpr;
        this._canvas.style.width = `${width}px`;
        this._canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        this._controller.resize(width, height, dpr);
    }

    open() {
        if (this.isOpen) return;
        this.isOpen = true;

        if (this._startTimer) {
            clearTimeout(this._startTimer);
            this._startTimer = null;
        }

        try {
            spaceAudio.playLaunchWarpSound();
            spaceAudio.startAmbient();
        } catch (e) { }

        // Camera warp-speed FOV effect into the solar system
        if (this.camera) {
            gsap.timeline()
                .to(this.camera, {
                    fov: 85,
                    duration: 0.7,
                    ease: 'power3.in',
                    onUpdate: () => this.camera.updateProjectionMatrix(),
                })
                .to(this.camera, {
                    fov: 45,
                    duration: 0.9,
                    ease: 'power2.out',
                    onUpdate: () => this.camera.updateProjectionMatrix(),
                });
        }

        // Fade out spiral intro overlay and reveal portfolio
        gsap.to(this._btnWrap, {
            opacity: 0,
            duration: 0.4,
            ease: 'power2.in',
        });

        gsap.to(this._overlay, {
            opacity: 0,
            duration: 0.75,
            ease: 'power2.inOut',
            onComplete: () => {
                this.destroy();
                window.dispatchEvent(new CustomEvent('intro-complete'));
            },
        });
    }

    update() {
        // AnimationController drives its own GSAP timeline
    }

    resize() {
        this._handleResize();
    }

    destroy() {
        window.removeEventListener('resize', this._onResize);
        if (this._controller) {
            this._controller.destroy();
            this._controller = null;
        }
        if (this._overlay && this._overlay.parentNode) {
            this._overlay.parentNode.removeChild(this._overlay);
        }
    }
}
