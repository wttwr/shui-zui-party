import type { Metadata } from 'next';
import './globals.css';
import './character-theme.css';
export const metadata: Metadata = { title: '谁最？ · 朋友默契小测试', description: '把日常变成一道题，看看朋友眼中的你。2–5 人线上派对游戏。', icons: {icon:'/favicon.svg'} };
export default function Layout({children}: {children:React.ReactNode}) {return <html lang="zh-CN"><body>{children}</body></html>}
