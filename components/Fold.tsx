// 두 면 사이의 접힘선. 붉은 실로 박은 바늘땀
export default function Fold() {
  return (
    <svg className="fold" aria-hidden="true">
      <g strokeDasharray="17 11" strokeLinecap="round">
        <line x1="8" x2="98%" y1="14.5" y2="14.5" stroke="#8E2A1F" strokeOpacity=".35" strokeWidth="5" />
        <line x1="8" x2="98%" y1="13" y2="13" stroke="#D24232" strokeWidth="4.2" />
        <line x1="8" x2="98%" y1="12" y2="12" stroke="#F59A8A" strokeWidth="1.1" />
      </g>
    </svg>
  );
}
