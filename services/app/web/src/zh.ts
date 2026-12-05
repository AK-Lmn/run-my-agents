// Simplified Chinese (zh) copy for the home and about pages, served under /zh/. Machine-written: it needs a native read.
// English stays the default at / (no auto-redirect); the two versions link to each other with hreflang.

export type Lang = "en" | "zh";

export interface Copy {
	lang: string;
	locale: string;
	about: string;
	play: string;
	switchLabel: string;
	switchTo: string;
	switchHref: string;
	tagline: string;
	description: string;
	pill: string;
	lede: string;
	orPlugin: string;
	inClaude: string;
	meta: string;
	demoNote: string;
	demoIntro: string;
	demoHint: string;
	termH: string;
	termSub: string;
	howH: string;
	howSub: string;
	steps: [string, string][];
	limitsH: string;
	limits: string[];
	footer: string;
	aboutTitle: string;
	aboutH1: string;
	aboutDescription: string;
	questions: string;
	aiH: string;
	faq: { q: string; a: string }[];
}

export const ZH: Copy = {
	lang: "zh",
	locale: "zh_CN",
	about: "关于",
	play: "试玩",
	switchLabel: "English",
	switchTo: "en",
	switchHref: "",
	tagline: "让多个 Claude Code 代理安全地共用一个仓库",
	description:
		"免费的 Claude Code 插件：代理要编辑的文件若刚被另一个会话改过，会先收到警告。无需服务器、账号或密钥，开源。",
	pill: "免费的 Claude Code 插件",
	lede: "在同一个仓库里同时运行多个 Claude Code 会话，避免它们互相覆盖对方的修改。",
	orPlugin: "或者直接在 Claude Code 中添加插件，无需安装应用：",
	inClaude: "在 Claude Code 中",
	meta: "无服务器，无账号，无密钥。一切都留在你的电脑上。",
	demoNote:
		"这是真实的看板，运行在虚构的会话上。点击一个代理，回答问题，发送消息。",
	demoIntro: "你的代理团队，共用一个仓库",
	demoHint: "每个代理都有自己的任务。点击查看它正在做什么。",
	termH: "你的代理会看到什么",
	termSub: "会话 2 想编辑会话 1 两分钟前改过的文件。",
	howH: "工作原理",
	howSub: "一个小钩子。是警告，不是锁。",
	steps: [
		["每次编辑都有记录", "Claude 编辑文件之前，钩子会记下是哪个会话动了它。"],
		[
			"重叠时给出警告",
			"如果另一个会话在过去 10 分钟内编辑过该文件，这次编辑会被拦下一次，并附上说明。",
		],
		["代理继续工作", "它重新读取文件后再次编辑。第二次尝试一定会通过。"],
	],
	limitsH: "目前还做不到的事",
	limits: [
		"只能看到这台电脑上的会话。",
		"看不到通过 sed 等 shell 命令所做的编辑。",
		"按整个文件匹配，而不是按行。",
	],
	footer: "MIT 许可证。由 Flisk 制作，通过 Flisk 在本地运行。",
	aboutTitle: "关于与常见问题",
	aboutH1: "关于 Run My Agents",
	aboutDescription:
		"Run My Agents 如何工作、会保存什么、目前还抓不到什么。让多个 Claude Code 代理安全地共用一个仓库。",
	questions: "常见问题",
	aiH: "让 AI 助手告诉你如何安装",
	faq: [
		{
			q: "如何在同一个仓库里运行多个 Claude Code 会话而不产生冲突？",
			a: "安装 Run My Agents。当某个会话要编辑的文件在过去 10 分钟内被你电脑上的另一个会话改过时，这次编辑会被拦下一次，并附上另一个会话的名称。代理重新读取文件后继续工作。",
		},
		{
			q: "它会锁定文件吗？",
			a: "不会。它只是警告，不是锁：如果代理再次做同样的编辑，就会直接通过。",
		},
		{
			q: "它支持 worktree 吗？",
			a: "支持。它按文件在磁盘上的完整路径匹配，所以同一文件夹中的会话会被匹配。不同 worktree 中的会话是各自独立的副本，不会互相覆盖。",
		},
		{
			q: "保存了什么，保存在哪里？",
			a: "只记录哪个会话在何时编辑了哪个文件，保存在你电脑上的 ~/.run-my-agents/claims.json 中。没有任何内容离开你的机器。",
		},
		{
			q: "目前还抓不到什么？",
			a: "其他电脑上的会话、通过 sed 等 shell 命令进行的编辑，以及同一文件内按行级别的重叠。",
		},
	],
};
