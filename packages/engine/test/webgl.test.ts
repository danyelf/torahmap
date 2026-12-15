import { describe, it, expect, beforeEach, vi } from 'vitest';
import { initWebGL, createProgram, ITEM_ATTRIBUTES, BARS, STANDOUT_MIN_PX } from '../src/index.ts';
import { createMockWebGL2Context, createMockCanvas } from './mocks.ts';

const shaderSourceOf = (gl: WebGL2RenderingContext, call: number): string =>
  (gl.shaderSource as any).mock.calls[call][1];

describe('initWebGL', () => {
  describe('successful context creation', () => {
    it('returns WebGL2RenderingContext when supported', () => {
      const canvas = createMockCanvas();
      const gl = initWebGL(canvas);

      expect(gl).toBeDefined();
      expect(canvas.getContext).toHaveBeenCalledWith('webgl2', { antialias: true });
    });

    it('passes antialias option to getContext', () => {
      const canvas = createMockCanvas();
      initWebGL(canvas);

      expect(canvas.getContext).toHaveBeenCalledWith('webgl2', { antialias: true });
    });

    it('returns the context object', () => {
      const canvas = createMockCanvas();
      const gl = initWebGL(canvas);

      expect(gl).toBeInstanceOf(Object);
      expect(gl.createShader).toBeDefined();
      expect(gl.createProgram).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('throws error when WebGL2 is not supported', () => {
      const canvas = createMockCanvas();
      canvas.getContext = vi.fn(() => null);

      expect(() => initWebGL(canvas)).toThrow('WebGL2 not supported');
    });

    it('throws error when getContext returns null', () => {
      const canvas = {
        getContext: vi.fn(() => null),
      } as unknown as HTMLCanvasElement;

      expect(() => initWebGL(canvas)).toThrow('WebGL2 not supported');
    });

    it('throws error when getContext returns undefined', () => {
      const canvas = {
        getContext: vi.fn(() => undefined),
      } as unknown as HTMLCanvasElement;

      expect(() => initWebGL(canvas)).toThrow('WebGL2 not supported');
    });
  });

  describe('context configuration', () => {
    it('requests webgl2 context type', () => {
      const canvas = createMockCanvas();
      const getContextSpy = canvas.getContext as any;

      initWebGL(canvas);

      expect(getContextSpy).toHaveBeenCalledTimes(1);
      const callArgs = getContextSpy.mock.calls[0];
      expect(callArgs[0]).toBe('webgl2');
    });

    it('enables antialiasing by default', () => {
      const canvas = createMockCanvas();
      const getContextSpy = canvas.getContext as any;

      initWebGL(canvas);

      const callArgs = getContextSpy.mock.calls[0];
      expect(callArgs[1]).toEqual({ antialias: true });
    });
  });
});

describe('createProgram', () => {
  let gl: WebGL2RenderingContext;
  let mockShader: WebGLShader;
  let mockProgram: WebGLProgram;

  beforeEach(() => {
    gl = createMockWebGL2Context();
    mockShader = {} as WebGLShader;
    mockProgram = {} as WebGLProgram;

    // Reset mocks to successful state
    gl.createShader = vi.fn(() => mockShader);
    gl.shaderSource = vi.fn();
    gl.compileShader = vi.fn();
    gl.getShaderParameter = vi.fn(() => true);
    gl.getShaderInfoLog = vi.fn(() => null);
    gl.createProgram = vi.fn(() => mockProgram);
    gl.attachShader = vi.fn();
    gl.linkProgram = vi.fn();
    gl.getProgramParameter = vi.fn(() => true);
    gl.getProgramInfoLog = vi.fn(() => null);
  });

  describe('successful program creation', () => {
    it('creates and returns a shader program', () => {
      const program = createProgram(gl);

      expect(program).toBeDefined();
      expect(program.program).toBe(mockProgram);
    });

    it('compiles both vertex and fragment shaders', () => {
      createProgram(gl);

      expect(gl.createShader).toHaveBeenCalledTimes(2);
      expect(gl.createShader).toHaveBeenCalledWith(gl.VERTEX_SHADER);
      expect(gl.createShader).toHaveBeenCalledWith(gl.FRAGMENT_SHADER);
    });

    it('sets shader source for both shaders', () => {
      createProgram(gl);

      expect(gl.shaderSource).toHaveBeenCalledTimes(2);
      expect(gl.shaderSource).toHaveBeenCalledWith(mockShader, expect.any(String));
    });

    it('compiles both shaders', () => {
      createProgram(gl);

      expect(gl.compileShader).toHaveBeenCalledTimes(2);
      expect(gl.compileShader).toHaveBeenCalledWith(mockShader);
    });

    it('checks compilation status for both shaders', () => {
      createProgram(gl);

      expect(gl.getShaderParameter).toHaveBeenCalledTimes(2);
      expect(gl.getShaderParameter).toHaveBeenCalledWith(mockShader, gl.COMPILE_STATUS);
    });

    it('creates a program', () => {
      createProgram(gl);

      expect(gl.createProgram).toHaveBeenCalledTimes(1);
    });

    it('attaches both shaders to program', () => {
      createProgram(gl);

      expect(gl.attachShader).toHaveBeenCalledTimes(2);
      expect(gl.attachShader).toHaveBeenCalledWith(mockProgram, mockShader);
    });

    it('links the program', () => {
      createProgram(gl);

      expect(gl.linkProgram).toHaveBeenCalledTimes(1);
      expect(gl.linkProgram).toHaveBeenCalledWith(mockProgram);
    });

    it('checks link status', () => {
      createProgram(gl);

      expect(gl.getProgramParameter).toHaveBeenCalledWith(mockProgram, gl.LINK_STATUS);
    });
  });

  describe('shader compilation', () => {
    it('compiles vertex shader with correct source', () => {
      createProgram(gl);

      const vertexSource = shaderSourceOf(gl, 0);

      expect(vertexSource).toContain('#version 300 es');
      expect(vertexSource).toContain('uniform vec2 u_resolution');
      expect(vertexSource).toContain('uniform vec2 u_pan');
      expect(vertexSource).toContain('uniform float u_zoom');
      expect(vertexSource).toContain('in vec4 a_rect');
      expect(vertexSource).toContain('in vec4 a_fill');
    });

    it('compiles fragment shader with correct source', () => {
      createProgram(gl);

      const fragmentSource = shaderSourceOf(gl, 1);

      expect(fragmentSource).toContain('#version 300 es');
      expect(fragmentSource).toContain('precision mediump float');
      expect(fragmentSource).toContain('flat in highp vec4 v_fill');
      expect(fragmentSource).toContain('out vec4 fragColor');
    });

    it('draws each square as two triangles, corners in a fixed order', () => {
      createProgram(gl);

      const vertexSource = shaderSourceOf(gl, 0);
      const table = vertexSource.match(/CORNERS\[6\] = vec2\[6\]\(([^;]*)\);/)?.[1] ?? '';
      const corners = [...table.matchAll(/vec2\(([\d.]+),\s*([\d.]+)\)/g)].map((m) => [
        Number(m[1]),
        Number(m[2]),
      ]);

      // uv runs 0 to 1 across the square; the stripes and dithering read it
      expect(corners).toEqual([
        [0, 0],
        [1, 0],
        [0, 1],
        [0, 1],
        [1, 0],
        [1, 1],
      ]);
    });

    it('vertex shader includes all required uniforms', () => {
      createProgram(gl);

      const vertexSource = shaderSourceOf(gl, 0);
      expect(vertexSource).toContain('uniform vec2 u_resolution');
      expect(vertexSource).toContain('uniform vec2 u_pan');
      expect(vertexSource).toContain('uniform float u_zoom');
    });

    it('fragment shader includes color interpolation logic', () => {
      createProgram(gl);

      const fragmentSource = shaderSourceOf(gl, 1);
      expect(fragmentSource).toContain('v_counts');
      expect(fragmentSource).toContain('v_uv');
      expect(fragmentSource).toContain('hash');
    });
  });

  describe('attribute locations', () => {
    it('looks up every square attribute by its name', () => {
      const program = createProgram(gl);

      const names = ITEM_ATTRIBUTES.map((a) => a.name);
      for (const name of names) {
        expect(gl.getAttribLocation).toHaveBeenCalledWith(mockProgram, name);
        expect(program.attribs[name]).toBe(vi.mocked(gl.getAttribLocation)(mockProgram, name));
      }
      expect(Object.keys(program.attribs)).toHaveLength(names.length);
    });
  });

  describe('uniform locations', () => {
    it('returns all required uniform locations', () => {
      const program = createProgram(gl);

      expect(program.uniforms).toBeDefined();
      expect(program.uniforms.resolution).toBeDefined();
      expect(program.uniforms.pan).toBeDefined();
      expect(program.uniforms.zoom).toBeDefined();
      expect(program.uniforms.ring).toBeDefined();
    });

    it('queries correct uniform names', () => {
      createProgram(gl);

      expect(gl.getUniformLocation).toHaveBeenCalledWith(mockProgram, 'u_resolution');
      expect(gl.getUniformLocation).toHaveBeenCalledWith(mockProgram, 'u_pan');
      expect(gl.getUniformLocation).toHaveBeenCalledWith(mockProgram, 'u_zoom');
    });

    it('stores uniform location objects', () => {
      const program = createProgram(gl);

      expect(program.uniforms.resolution).toBeInstanceOf(Object);
      expect(program.uniforms.pan).toBeInstanceOf(Object);
      expect(program.uniforms.zoom).toBeInstanceOf(Object);
    });
  });

  describe('error handling - shader compilation', () => {
    it('throws error when vertex shader creation fails', () => {
      gl.createShader = vi.fn(() => null);

      expect(() => createProgram(gl)).toThrow('Failed to create shader');
    });

    it('throws error when fragment shader creation fails', () => {
      let callCount = 0;
      gl.createShader = vi.fn(() => {
        callCount++;
        return callCount === 1 ? mockShader : null;
      });

      expect(() => createProgram(gl)).toThrow('Failed to create shader');
    });

    it('throws error when vertex shader compilation fails', () => {
      gl.getShaderParameter = vi.fn(() => false);
      gl.getShaderInfoLog = vi.fn(() => 'Vertex shader compilation error');

      expect(() => createProgram(gl)).toThrow('Vertex shader compilation error');
    });

    it('throws error when fragment shader compilation fails', () => {
      let callCount = 0;
      gl.getShaderParameter = vi.fn(() => {
        callCount++;
        return callCount === 1 ? true : false;
      });
      gl.getShaderInfoLog = vi.fn(() => 'Fragment shader compilation error');

      expect(() => createProgram(gl)).toThrow('Fragment shader compilation error');
    });

    it('throws generic error when shader compilation fails with no log', () => {
      gl.getShaderParameter = vi.fn(() => false);
      gl.getShaderInfoLog = vi.fn(() => null);

      expect(() => createProgram(gl)).toThrow('Shader compilation failed');
    });

    it('throws error with empty string log', () => {
      gl.getShaderParameter = vi.fn(() => false);
      gl.getShaderInfoLog = vi.fn(() => '');

      expect(() => createProgram(gl)).toThrow('Shader compilation failed');
    });

    it('includes shader info log in error message', () => {
      gl.getShaderParameter = vi.fn(() => false);
      const errorLog = 'ERROR: 0:1: Syntax error at token "uniform"';
      gl.getShaderInfoLog = vi.fn(() => errorLog);

      expect(() => createProgram(gl)).toThrow(errorLog);
    });
  });

  describe('error handling - program linking', () => {
    it('throws error when program creation fails', () => {
      gl.createProgram = vi.fn(() => null) as unknown as () => WebGLProgram;

      expect(() => createProgram(gl)).toThrow('Failed to create program');
    });

    it('throws error when program linking fails', () => {
      gl.getProgramParameter = vi.fn(() => false);
      gl.getProgramInfoLog = vi.fn(() => 'Program linking failed: attribute mismatch');

      expect(() => createProgram(gl)).toThrow('Program linking failed: attribute mismatch');
    });

    it('throws generic error when linking fails with no log', () => {
      gl.getProgramParameter = vi.fn(() => false);
      gl.getProgramInfoLog = vi.fn(() => null);

      expect(() => createProgram(gl)).toThrow('Program linking failed');
    });

    it('throws error with empty program info log', () => {
      gl.getProgramParameter = vi.fn(() => false);
      gl.getProgramInfoLog = vi.fn(() => '');

      expect(() => createProgram(gl)).toThrow('Program linking failed');
    });

    it('includes program info log in error message', () => {
      gl.getProgramParameter = vi.fn(() => false);
      const errorLog = 'ERROR: Missing vertex shader output';
      gl.getProgramInfoLog = vi.fn(() => errorLog);

      expect(() => createProgram(gl)).toThrow(errorLog);
    });
  });

  describe('shader program structure', () => {
    it('returns object with program, attribs, and uniforms', () => {
      const program = createProgram(gl);

      expect(program).toHaveProperty('program');
      expect(program).toHaveProperty('attribs');
      expect(program).toHaveProperty('uniforms');
    });

    it('program property contains WebGLProgram', () => {
      const program = createProgram(gl);

      expect(program.program).toBe(mockProgram);
    });

    it('looks up every uniform the shader takes', () => {
      const program = createProgram(gl);

      const uniformKeys = Object.keys(program.uniforms);
      expect(uniformKeys).toContain('resolution');
      expect(uniformKeys).toContain('pan');
      expect(uniformKeys).toContain('zoom');
      expect(uniformKeys).toContain('fade');
      expect(uniformKeys).toContain('ring');
      expect(uniformKeys).toContain('hovered');
      expect(uniformKeys).toContain('standoutSide');
      expect(uniformKeys).toContain('drawingStandouts');
    });
  });

  describe('execution order', () => {
    it('creates vertex shader before fragment shader', () => {
      const createShaderCalls: number[] = [];
      gl.createShader = vi.fn((type) => {
        createShaderCalls.push(type);
        return mockShader;
      });

      createProgram(gl);

      expect(createShaderCalls[0]).toBe(gl.VERTEX_SHADER);
      expect(createShaderCalls[1]).toBe(gl.FRAGMENT_SHADER);
    });

    it('compiles shaders before creating program', () => {
      const callOrder: string[] = [];
      gl.compileShader = vi.fn(() => callOrder.push('compile'));
      gl.createProgram = vi.fn(() => {
        callOrder.push('createProgram');
        return mockProgram;
      });

      createProgram(gl);

      expect(callOrder.indexOf('compile')).toBeLessThan(callOrder.indexOf('createProgram'));
    });

    it('attaches shaders before linking', () => {
      const callOrder: string[] = [];
      gl.attachShader = vi.fn(() => callOrder.push('attach'));
      gl.linkProgram = vi.fn(() => callOrder.push('link'));

      createProgram(gl);

      const firstAttach = callOrder.indexOf('attach');
      const link = callOrder.indexOf('link');
      expect(firstAttach).toBeLessThan(link);
    });

    it('links program before querying attribute locations', () => {
      const callOrder: string[] = [];
      gl.linkProgram = vi.fn(() => callOrder.push('link'));
      gl.getAttribLocation = vi.fn(() => {
        callOrder.push('getAttrib');
        return 0;
      });

      createProgram(gl);

      expect(callOrder.indexOf('link')).toBeLessThan(callOrder.indexOf('getAttrib'));
    });

    it('links program before querying uniform locations', () => {
      const callOrder: string[] = [];
      gl.linkProgram = vi.fn(() => callOrder.push('link'));
      gl.getUniformLocation = vi.fn(() => {
        callOrder.push('getUniform');
        return {} as WebGLUniformLocation;
      });

      createProgram(gl);

      expect(callOrder.indexOf('link')).toBeLessThan(callOrder.indexOf('getUniform'));
    });
  });

  describe('shader source validation', () => {
    it('vertex shader uses GLSL ES 3.0', () => {
      createProgram(gl);
      const vertexSource = shaderSourceOf(gl, 0);
      expect(vertexSource).toMatch(/^#version 300 es/);
    });

    it('fragment shader uses GLSL ES 3.0', () => {
      createProgram(gl);
      const fragmentSource = shaderSourceOf(gl, 1);
      expect(fragmentSource).toMatch(/^#version 300 es/);
    });

    it('vertex shader passes both pictures, fill and ring, to the fragment shader', () => {
      createProgram(gl);
      const vertexSource = shaderSourceOf(gl, 0);

      for (const name of ['v_fill', 'v_ring', 'v_nextFill', 'v_nextRing']) {
        expect(vertexSource).toContain(`flat out highp vec4 ${name}`);
      }
      expect(vertexSource).toContain('v_fill = a_fill');
    });

    it('fragment shader receives both pictures, and their stripe counts, unblended', () => {
      createProgram(gl);
      const fragmentSource = shaderSourceOf(gl, 1);

      for (const name of ['v_fill', 'v_ring', 'v_nextFill', 'v_nextRing']) {
        expect(fragmentSource).toContain(`flat in highp vec4 ${name}`);
      }
      expect(fragmentSource).toContain('flat in ivec4 v_counts');
    });

    it('both shaders read the ring widths', () => {
      createProgram(gl);
      expect(shaderSourceOf(gl, 0)).toContain('uniform highp vec3 u_ring');
      expect(shaderSourceOf(gl, 1)).toContain('uniform highp vec3 u_ring');
    });

    it('measures the ring in from the drawn edge', () => {
      createProgram(gl);
      expect(shaderSourceOf(gl, 1)).toContain('float inset = (u_ring.x + u_ring.y) * ringShare');
    });

    it('vertex shader transforms positions correctly', () => {
      createProgram(gl);
      const vertexSource = shaderSourceOf(gl, 0);

      expect(vertexSource).toContain('mix(rect.xy, rect.zw, uv)');
      expect(vertexSource).toContain('(world + u_pan) * u_zoom');
      expect(vertexSource).toContain('* u_zoom');
      expect(vertexSource).toContain('gl_Position');
    });
  });

  describe('WebGL state management', () => {
    it('does not modify global WebGL state', () => {
      createProgram(gl);

      // createProgram should not call state-changing functions like useProgram
      expect(gl.useProgram).not.toHaveBeenCalled();
    });
  });

  describe('edge cases', () => {
    it('handles very long shader info logs', () => {
      gl.getShaderParameter = vi.fn(() => false);
      const longLog = 'ERROR: '.repeat(1000);
      gl.getShaderInfoLog = vi.fn(() => longLog);

      expect(() => createProgram(gl)).toThrow(longLog);
    });

    it('handles shader info log with special characters', () => {
      gl.getShaderParameter = vi.fn(() => false);
      const specialLog = 'ERROR: Invalid character \n\t\r "quotes" \'apostrophes\'';
      gl.getShaderInfoLog = vi.fn(() => specialLog);

      expect(() => createProgram(gl)).toThrow(specialLog);
    });

    it('handles multiple rapid program creations', () => {
      for (let i = 0; i < 10; i++) {
        const program = createProgram(gl);
        expect(program).toBeDefined();
      }

      expect(gl.createShader).toHaveBeenCalledTimes(20); // 2 per program
      expect(gl.createProgram).toHaveBeenCalledTimes(10);
    });
  });
});

describe('the standout size', () => {
  // The shader turns a square into a standout only below STANDOUT_MIN_PX, so
  // a square that has started widening into a bar must be below it too.
  it('is above the size bars start at, on the coarsest screen', () => {
    const coarsestDevicePixelsPerCssPixel = 1;
    const standoutDevicePx = STANDOUT_MIN_PX * coarsestDevicePixelsPerCssPixel;
    expect(standoutDevicePx).toBeGreaterThan(BARS.START_PX);
  });
});
