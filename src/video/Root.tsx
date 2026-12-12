import { Composition } from "remotion";
import { EarcutVideo, durationFrames, type EarcutVideoProps } from "./EarcutVideo";

// Entry for server-side rendering (bundled and served from app.earcut.com/remotion/).
export function Root() {
  return (
    <Composition
      id="EarcutVideo"
      component={EarcutVideo}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={450}
      defaultProps={{ spec: null as never } as EarcutVideoProps}
      calculateMetadata={({ props }: { props: EarcutVideoProps }) => ({ durationInFrames: durationFrames(props.spec), fps: props.spec.format.fps, width: props.spec.format.width, height: props.spec.format.height })}
    />
  );
}
