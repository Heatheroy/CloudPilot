import React from 'react'
import { AppWindow, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Bot, Boxes, BrainCircuit, Calculator, CalendarDays, ChartColumn, ChartNoAxesCombined, ChartPie, Check, ChevronDown, ChevronRight, Circle, CircleCheck, CircleHelp, ClipboardCheck, Clock, Command, Database, Expand, Factory, FileText, FolderOpen, Gauge, GitCompareArrows, Globe, GraduationCap, HardDrive, Info, Layers3, LayoutDashboard, Lightbulb, ListOrdered, LockKeyhole, Menu, MessageSquareText, Mic, MousePointerClick, Network, Plus, Printer, Radar, ReceiptText, RotateCcw, ScanSearch, Send, Server, ShieldAlert, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, TrendingUp, TriangleAlert, Wallet, Waypoints, Workflow } from 'lucide-react'

const Lucide = { AppWindow, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Bot, Boxes, BrainCircuit, Calculator, CalendarDays, ChartColumn, ChartNoAxesCombined, ChartPie, Check, ChevronDown, ChevronRight, Circle, CircleCheck, CircleHelp, ClipboardCheck, Clock, Command, Database, Expand, Factory, FileText, FolderOpen, Gauge, GitCompareArrows, Globe, GraduationCap, HardDrive, Info, Layers3, LayoutDashboard, Lightbulb, ListOrdered, LockKeyhole, Menu, MessageSquareText, Mic, MousePointerClick, Network, Plus, Printer, Radar, ReceiptText, RotateCcw, ScanSearch, Send, Server, ShieldAlert, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, TrendingUp, TriangleAlert, Wallet, Waypoints, Workflow }

export function Icon({ name, size = 18, strokeWidth = 1.8, ...props }) {
  const C = Lucide[name] || Lucide.Circle
  return <C size={size} strokeWidth={strokeWidth} {...props} />
}

export function BrandMark({size=34}) {
  return <img src="/cloudpilot.svg" width={size} height={size} alt=""/>
}
