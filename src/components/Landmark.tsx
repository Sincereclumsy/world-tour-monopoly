import type { ReactNode } from 'react'

/**
 * 27 座城市的地标剪影。渲染在格子底部，以很低的透明度作为霓虹水印。
 * 统一使用 100 × 60 的坐标系，地面基线在 y = 57。
 */
export function Landmark({ id }: { id: number }) {
  let art: ReactNode = null

  switch (id) {
    case 1: // 马德里 · 阿尔卡拉门
      art = (
        <g>
          <path d="M4 57V36h14v-6h6v6h6V24h14v12h12V24h14v12h6v-6h6v6h14v21H4Z" />
          <path d="M37 24 50 14l13 10Z" opacity=".8" />
        </g>
      )
      break

    case 3: // 巴塞罗那 · 圣家堂
      art = (
        <g>
          <rect x="8" y="44" width="84" height="13" />
          <path d="M18 44V24l4-10 4 10v20Z" />
          <path d="M32 44V18l4-10 4 10v26Z" />
          <path d="M46 44V22l4-14 4 14v22Z" />
          <path d="M60 44V16l4-8 4 8v28Z" />
          <path d="M74 44V26l4-8 4 8v18Z" />
          <path d="M36 2v6M34 4h4M50 2v6M48 4h4" fill="none" stroke="currentColor" strokeWidth="1" opacity=".7" />
        </g>
      )
      break

    case 5: // 里约热内卢 · 基督像
      art = (
        <g>
          <path d="M0 57 18 44l14 8 16-14 20 15 16-8 16 7v5H0Z" opacity=".55" />
          <path d="M44 42h12l-2 15H46Z" />
          <path d="M47 42V26h6v16Z" />
          <path d="M32 26h36v4H32Z" />
          <circle cx="50" cy="20" r="3.5" />
        </g>
      )
      break

    case 7: // 圣保罗 · MASP + 天际线
      art = (
        <g>
          <rect x="6" y="38" width="88" height="5" />
          <rect x="12" y="43" width="7" height="14" />
          <rect x="81" y="43" width="7" height="14" />
          <rect x="24" y="28" width="9" height="29" opacity=".65" />
          <rect x="38" y="20" width="12" height="37" opacity=".9" />
          <rect x="56" y="26" width="9" height="31" opacity=".65" />
          <rect x="70" y="14" width="6" height="43" opacity=".8" />
          <path d="M73 14V6" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 8: // 巴西利亚 · 国会大厦
      art = (
        <g>
          <rect x="12" y="12" width="5" height="45" />
          <rect x="20" y="12" width="5" height="45" />
          <path d="M36 57a12 12 0 0 1 24 0Z" />
          <path d="M70 50a14 8 0 0 0 28 0v7H70Z" opacity=".8" />
          <rect x="76" y="30" width="16" height="20" opacity=".8" />
          <path d="M76 30l8-6 8 6" fill="none" stroke="currentColor" strokeWidth="1" opacity=".6" />
        </g>
      )
      break

    case 9: // 罗马 · 斗兽场
      art = (
        <g>
          <path
            fillRule="evenodd"
            d="M10 57V34q0-10 16-10h48q16 0 16 10v23H10Zm8 0V40h8v17h-8Zm15 0V40h8v17h-8Zm15 0V40h8v17h-8Zm15 0V40h8v17h-8Zm15 0V40h8v17h-8Z"
          />
          <path d="M10 34h80" fill="none" stroke="currentColor" strokeWidth="1" opacity=".4" />
        </g>
      )
      break

    case 11: // 米兰 · 大教堂尖顶
      art = (
        <g>
          <rect x="4" y="42" width="92" height="15" />
          <path d="M12 42l3-14 3 14Z" />
          <path d="M22 42l3-20 3 20Z" />
          <path d="M32 42l3-13 3 13Z" />
          <path d="M42 42l3-24 3 24Z" />
          <path d="M52 42l3-15 3 15Z" />
          <path d="M62 42l3-22 3 22Z" />
          <path d="M72 42l3-12 3 12Z" />
          <path d="M82 42l3-18 3 18Z" />
          <path d="M48 18V8M45 10h6" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 13: // 威尼斯 · 圣马可钟楼
      art = (
        <g>
          <rect x="32" y="20" width="14" height="37" />
          <path d="M29 20 39 7l10 13Z" />
          <rect x="60" y="36" width="28" height="21" opacity=".75" />
          <path d="M64 36V28h20v8" fill="none" stroke="currentColor" strokeWidth="1" opacity=".55" />
          <path d="M16 52q8 6 16 0 8 6 16 0" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".6" />
        </g>
      )
      break

    case 14: // 大阪 · 大阪城
      art = (
        <g>
          <path d="M18 57V44h64v13Z" />
          <path d="M26 44 50 30l24 14Z" />
          <path d="M32 34 50 22l18 12Z" />
          <path d="M38 24 50 14l12 10Z" />
          <rect x="49" y="8" width="2" height="7" />
        </g>
      )
      break

    case 16: // 京都 · 鸟居 + 五重塔
      art = (
        <g>
          <path d="M12 16h44v4H12Z" />
          <path d="M16 25h36v3H16Z" />
          <rect x="19" y="20" width="4" height="37" />
          <rect x="45" y="20" width="4" height="37" />
          <rect x="64" y="36" width="26" height="21" />
          <path d="M60 36 77 24l17 12Z" />
          <path d="M64 25 77 16l13 9Z" />
          <path d="M68 17 77 10l9 7Z" />
        </g>
      )
      break

    case 17: // 东京 · 东京塔
      art = (
        <g>
          <path d="M40 57 47 12h6l7 45Z" />
          <path d="M36 57h28" fill="none" stroke="currentColor" strokeWidth="2" opacity=".7" />
          <path d="M45 40h10M47 28h6" fill="none" stroke="currentColor" strokeWidth="1" opacity=".45" />
          <path d="M50 12V2" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 18: // 深圳 · 平安金融中心与天际线
      art = (
        <g>
          <path d="M38 57c0-17 4-29 12-29s12 12 12 29h-5c0-14-3-24-7-24s-7 10-7 24Z" />
          <path d="M42 26h16M43 34h14M45 42h10" fill="none" stroke="currentColor" strokeWidth="1" opacity=".45" />
          <rect x="16" y="44" width="11" height="13" opacity=".55" />
          <rect x="73" y="40" width="12" height="17" opacity=".55" />
          <path d="M50 28V8" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 19: // 北京 · 天坛
      art = (
        <g>
          <rect x="14" y="50" width="72" height="7" />
          <path d="M20 44q30-12 60 0v6H20Z" />
          <path d="M26 34q24-10 48 0v5H26Z" />
          <path d="M32 24q18-9 36 0v5H32Z" />
          <rect x="47" y="10" width="6" height="6" />
          <path d="M50 10V4" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 21: // 上海 · 东方明珠
      art = (
        <g>
          <rect x="46" y="12" width="7" height="45" />
          <circle cx="49.5" cy="20" r="7" />
          <circle cx="49.5" cy="36" r="5" />
          <circle cx="49.5" cy="47" r="3" />
          <path d="M28 57h44" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".6" />
          <rect x="28" y="44" width="9" height="13" opacity=".6" />
          <rect x="62" y="40" width="9" height="17" opacity=".6" />
        </g>
      )
      break

    case 22: // 香港 · 中银大厦（香港现在位于原命运格）
    case 23: // 香港 · 中银大厦
      art = (
        <g>
          <rect x="6" y="34" width="10" height="23" opacity=".6" />
          <rect x="20" y="26" width="8" height="31" opacity=".6" />
          <rect x="66" y="28" width="9" height="29" opacity=".6" />
          <rect x="80" y="38" width="12" height="19" opacity=".6" />
          <path d="M38 57V12l18 8v37Z" />
          <path d="M38 42l18 8M38 50l18-8" fill="none" stroke="currentColor" strokeWidth="1" opacity=".45" />
          <path d="M47 12V4" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 24: // 巴黎 · 埃菲尔铁塔
      art = (
        <g>
          <path d="M30 57 46 24h8l16 33h-8L50 30 38 57Z" />
          <path d="M40 24h20v4H40Z" />
          <path d="M45 16h10l-5-10Z" />
          <path d="M50 6V1" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M43 40h14" fill="none" stroke="currentColor" strokeWidth="1" opacity=".4" />
        </g>
      )
      break

    case 25: // 里昂 · 富维耶圣母院（里昂现在位于原命运格）
    case 26: // 里昂 · 富维耶圣母院
      art = (
        <g>
          <path d="M0 57 30 40l28 15 22-9 20 11Z" opacity=".5" />
          <rect x="32" y="26" width="36" height="22" />
          <rect x="38" y="14" width="7" height="12" />
          <rect x="55" y="14" width="7" height="12" />
          <path d="M34 26 51 15l17 11Z" />
          <circle cx="51" cy="31" r="3" fill="none" stroke="currentColor" strokeWidth="1" opacity=".6" />
        </g>
      )
      break

    case 27: // 马赛 · 守护圣母圣殿
      art = (
        <g>
          <path d="M0 57 24 42l24 13 22-8 30 10Z" opacity=".5" />
          <rect x="42" y="18" width="16" height="28" />
          <rect x="38" y="27" width="24" height="8" />
          <path d="M42 18 50 7l8 11Z" />
          <rect x="48" y="2" width="4" height="6" />
        </g>
      )
      break

    case 28: // 伦敦 · 大本钟 + 伦敦眼
      art = (
        <g>
          <rect x="28" y="18" width="12" height="39" />
          <path d="M26 18 34 6l8 12Z" />
          <circle cx="34" cy="26" r="3" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <rect x="54" y="38" width="38" height="19" opacity=".4" />
          <circle cx="76" cy="30" r="15" fill="none" stroke="currentColor" strokeWidth="2" />
          <path
            d="M76 15v30M61 30h30M66 19l20 22M86 19 66 41"
            fill="none"
            stroke="currentColor"
            strokeWidth=".8"
            opacity=".5"
          />
          <path d="M76 45v12" fill="none" stroke="currentColor" strokeWidth="1" opacity=".6" />
        </g>
      )
      break

    case 29: // 曼彻斯特 · 工业烟囱
      art = (
        <g>
          <rect x="6" y="42" width="88" height="15" opacity=".4" />
          <rect x="18" y="24" width="8" height="33" />
          <rect x="32" y="32" width="6" height="25" opacity=".8" />
          <rect x="46" y="20" width="8" height="37" />
          <path d="M62 57q10-28 30-22" fill="none" stroke="currentColor" strokeWidth="3" opacity=".75" />
          <rect x="70" y="44" width="22" height="13" opacity=".5" />
          <circle cx="22" cy="16" r="3" opacity=".3" />
          <circle cx="30" cy="10" r="2" opacity=".22" />
        </g>
      )
      break

    case 31: // 爱丁堡 · 爱丁堡城堡
      art = (
        <g>
          <path d="M0 57 20 44l16 6 16-10 20 10 14-6 14 13Z" opacity=".5" />
          <rect x="24" y="24" width="50" height="24" />
          <rect x="20" y="18" width="10" height="30" />
          <rect x="68" y="18" width="10" height="30" />
          <path d="M20 18 25 9l5 9ZM68 18 73 9l5 9Z" />
          <rect x="45" y="14" width="8" height="10" />
          <path d="M49 6v8" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 32: // 柏林 · 勃兰登堡门 + 电视塔
      art = (
        <g>
          <rect x="6" y="34" width="58" height="23" />
          <rect x="10" y="20" width="5" height="37" />
          <rect x="21" y="20" width="5" height="37" />
          <rect x="32" y="20" width="5" height="37" />
          <rect x="43" y="20" width="5" height="37" />
          <rect x="54" y="20" width="5" height="37" />
          <path d="M6 20h58v-6H6Z" />
          <path d="M78 57V18l6-10 6 10v39Z" />
          <circle cx="84" cy="20" r="4" />
        </g>
      )
      break

    case 34: // 慕尼黑 · 圣母教堂双塔
      art = (
        <g>
          <rect x="16" y="30" width="68" height="27" />
          <rect x="23" y="16" width="12" height="18" />
          <rect x="65" y="16" width="12" height="18" />
          <path d="M23 16q6-10 12 0Z" />
          <path d="M65 16q6-10 12 0Z" />
          <rect x="48" y="10" width="4" height="20" />
          <path d="M50 10V4" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 35: // 法兰克福 · 金融区天际线
      art = (
        <g>
          <rect x="6" y="36" width="12" height="21" opacity=".55" />
          <rect x="22" y="24" width="10" height="33" />
          <rect x="36" y="12" width="12" height="45" />
          <path d="M52 57V26l8-8v39Z" />
          <rect x="64" y="30" width="10" height="27" opacity=".75" />
          <rect x="78" y="38" width="14" height="19" opacity=".55" />
          <path d="M42 12V4" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 36: // 纽约 · 自由女神 + 天际线
      art = (
        <g>
          <rect x="4" y="38" width="72" height="19" opacity=".35" />
          <rect x="10" y="26" width="8" height="31" opacity=".55" />
          <rect x="22" y="30" width="7" height="27" opacity=".55" />
          <rect x="33" y="20" width="10" height="37" opacity=".65" />
          <rect x="47" y="28" width="8" height="29" opacity=".55" />
          <rect x="59" y="18" width="9" height="39" opacity=".65" />
          <path d="M84 52V38" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="84" cy="34" r="2.5" />
          <path d="M78 38h12" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M84 32V24" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M82 24h4" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      )
      break

    case 37: // 芝加哥 · 威利斯大厦
      art = (
        <g>
          <rect x="8" y="38" width="80" height="19" opacity=".35" />
          <rect x="20" y="30" width="10" height="27" opacity=".65" />
          <rect x="36" y="16" width="16" height="41" />
          <rect x="40" y="6" width="3" height="10" />
          <rect x="46" y="10" width="2" height="6" />
          <rect x="58" y="26" width="10" height="31" opacity=".75" />
          <rect x="74" y="34" width="14" height="23" opacity=".55" />
        </g>
      )
      break

    case 39: // 洛杉矶 · 棕榈树 + 山坡招牌
      art = (
        <g>
          <path d="M0 57 18 40l22 10 20-8 22 8 18-6v13Z" opacity=".45" />
          <path d="M18 52V28" fill="none" stroke="currentColor" strokeWidth="3" />
          <path
            d="M18 28q-10-4-14 3M18 28q10-6 16 1M18 28q-6-10-4-16M18 28q8-8 12-12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M44 52V32" fill="none" stroke="currentColor" strokeWidth="3" />
          <path
            d="M44 32q-8-4-12 2M44 32q8-6 14 0M44 32q-4-8-2-14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect x="62" y="34" width="30" height="16" />
          <path d="M66 39h22M66 43h16" fill="none" stroke="currentColor" strokeWidth="1" opacity=".35" />
          <circle cx="84" cy="18" r="7" opacity=".3" />
        </g>
      )
      break

    default:
      art = (
        <g>
          <rect x="14" y="30" width="14" height="27" />
          <rect x="34" y="18" width="16" height="39" />
          <rect x="58" y="26" width="12" height="31" />
          <rect x="76" y="36" width="12" height="21" />
        </g>
      )
  }

  return (
    <svg
      viewBox="0 0 100 60"
      className="landmark-svg"
      preserveAspectRatio="xMidYMax meet"
      fill="currentColor"
      aria-hidden
    >
      {art}
      <path className="landmark-ground" d="M0 57H100" />
    </svg>
  )
}
