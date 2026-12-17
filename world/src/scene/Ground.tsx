export function Ground() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#a3b894" />
      </mesh>
      {/* main road between the housing and employment districts, through the output roundabout */}
      <mesh position={[-0.5, 0.02, -8]} receiveShadow>
        <boxGeometry args={[1.6, 0.04, 40]} />
        <meshStandardMaterial color="#5d626d" />
      </mesh>
      {/* cross road between the south districts and the north districts */}
      <mesh position={[-9, 0.02, -8.5]} receiveShadow>
        <boxGeometry args={[60, 0.04, 1.6]} />
        <meshStandardMaterial color="#5d626d" />
      </mesh>
      {/* road out to the industrial district */}
      <mesh position={[-17, 0.02, 7]} receiveShadow>
        <boxGeometry args={[34, 0.04, 1.4]} />
        <meshStandardMaterial color="#5d626d" />
      </mesh>
    </group>
  );
}
