import { Bloom, EffectComposer, GodRays, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useSun } from './sun';

/** High quality only: soft contact shadows, shafts of sunlight, glow round bright things, and slightly darker corners. */
export default function Effects() {
  const sun = useSun((s) => s.disc);
  return (
    <EffectComposer key={sun?.uuid ?? 'none'} multisampling={2} enableNormalPass={false} autoClear={false}>
      <N8AO aoRadius={1.1} distanceFalloff={1.2} intensity={2.4} quality="medium" halfRes />
      {sun ? <GodRays sun={sun} samples={26} density={0.94} decay={0.93} weight={0.32} exposure={0.34} resolutionScale={0.4} blur /> : <></>}
      <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1.1} luminanceSmoothing={0.3} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.24} darkness={0.5} />
    </EffectComposer>
  );
}
