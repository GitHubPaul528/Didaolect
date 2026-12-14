import type {Metadata} from 'next';import './globals.css';import './overrides.css';
export const metadata:Metadata={title:'Didaolect 地道｜粤语与闽南语歌词标注',description:'歌词、标准注音与普通话近音三行对照。'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="zh-CN"><body>{children}</body></html>}
