import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  ShaderGradientCanvas,
  ShaderGradient
} from '@shadergradient/react';

function ShaderBackground() {
  return (
    <ShaderGradientCanvas
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%'
      }}
      pixelDensity={1.5}
      fov={45}
    >
      <ShaderGradient
        animate="on"
        type="waterPlane"
        uSpeed={0.2}
        uStrength={3.4}
        color1="#073B4C"
        color2="#087E8B"
        color3="#0B2D39"
      />
    </ShaderGradientCanvas>
  );
}

let root = null;

window.mountShaderGradient = (element) => {
  if (!element) return;

  if (root) root.unmount();

  root = createRoot(element);
  root.render(<ShaderBackground />);
};

window.unmountShaderGradient = () => {
  if (root) {
    root.unmount();
    root = null;
  }
};
