import React, { useState, useRef, useMemo } from 'react';
import {
  X,
  Sparkles,
  Camera,
  Upload,
  Receipt,
  Users,
  MessageSquare,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Calendar,
  DollarSign,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Tag,
  Eye,
  RefreshCw,
  Edit3,
  Layers,
  ArrowRight,
  ShieldCheck,
  Check,
  CheckCheck,
  EyeOff,
  FolderOpen,
  FolderPlus,
} from 'lucide-react';
import {
  Group,
  Expense,
  Member,
  ExpenseCategory,
  SplitDetail,
  ExtractedExpense,
  ExtractedMember,
  ExtractedGroupData,
  ImageExtractionResult,
} from '../../types';
import { StorageService } from '../../utils/storage';
import { formatCurrency } from '../../utils/currency';
import { getAvatarGradient } from '../../utils/colors';

interface SmartImageExtractorModalProps {
  isOpen: boolean;
  onClose: () => void;
  groups: Group[];
  activeGroupId?: string;
  currentUser: Member;
  onExpensesAdded?: (newExpenses: Expense[], targetGroupId: string) => void;
  onGroupCreated?: (newGroup: Group, newExpenses: Expense[]) => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'Food & Drink',
  'Groceries',
  'Housing & Rent',
  'Transportation',
  'Utilities',
  'Entertainment',
  'Shopping',
  'Travel',
  'Healthcare',
  'Other',
];

export const SmartImageExtractorModal: React.FC<SmartImageExtractorModalProps> = ({
  isOpen,
  onClose,
  groups,
  activeGroupId,
  currentUser,
  onExpensesAdded,
  onGroupCreated,
}) => {
  // Input / Image state
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [hint, setHint] = useState<string>('auto');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showImageZoom, setShowImageZoom] = useState(false);

  // Extracted organized state
  const [extractedResult, setExtractedResult] = useState<ImageExtractionResult | null>(null);
  const [targetMode, setTargetMode] = useState<'existing' | 'new'>('existing');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(() => {
    if (activeGroupId && groups.some((g) => g.id === activeGroupId)) {
      return activeGroupId;
    }
    return groups[0]?.id || '';
  });

  // Group creation fields
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCategory, setNewGroupCategory] = useState('Trip');
  const [newGroupCurrency, setNewGroupCurrency] = useState('$');

  // Members list (combines existing group members and newly discovered members)
  const [organizedMembers, setOrganizedMembers] = useState<ExtractedMember[]>([]);
  const [newMemberInput, setNewMemberInput] = useState('');

  // Expenses list
  const [organizedExpenses, setOrganizedExpenses] = useState<ExtractedExpense[]>([]);
  const [expandedExpenseId, setExpandedExpenseId] = useState<string | null>(null);

  // Feedback state
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Target group object
  const targetGroup = useMemo(() => {
    return groups.find((g) => g.id === selectedGroupId) || groups[0];
  }, [groups, selectedGroupId]);

  if (!isOpen) return null;

  // -------------------------------------------------------------
  // Sample Synthetic Image Generators (for immediate 1-click test)
  // -------------------------------------------------------------
  const generateSampleImage = (type: 'receipt' | 'chat' | 'ledger') => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (type === 'receipt') {
      canvas.width = 480;
      canvas.height = 640;
      // White receipt background with slight paper texture
      ctx.fillStyle = '#fbfbfc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#1e293b';

      ctx.textAlign = 'center';
      ctx.font = 'bold 24px monospace';
      ctx.fillText("BELLA ITALIA BISTRO", 240, 50);
      ctx.font = '14px monospace';
      ctx.fillText("104 Market St, San Francisco CA", 240, 75);
      ctx.fillText("Date: 2026-09-08 19:42   Table #14", 240, 95);
      ctx.fillText("------------------------------------------", 240, 115);

      ctx.textAlign = 'left';
      ctx.font = '16px monospace';
      const items = [
        { name: "2x Margherita Pizza", price: "$36.00" },
        { name: "1x Truffle Tagliatelle", price: "$24.50" },
        { name: "3x San Pellegrino", price: "$13.50" },
        { name: "1x Tiramisu Della Casa", price: "$11.00" },
        { name: "2x Espresso Doppio", price: "$8.00" },
      ];

      let y = 150;
      items.forEach((item) => {
        ctx.fillText(item.name, 40, y);
        ctx.textAlign = 'right';
        ctx.fillText(item.price, 440, y);
        ctx.textAlign = 'left';
        y += 35;
      });

      y += 20;
      ctx.textAlign = 'center';
      ctx.fillText("------------------------------------------", 240, y);
      y += 30;

      ctx.textAlign = 'left';
      ctx.fillText("Subtotal:", 40, y);
      ctx.textAlign = 'right';
      ctx.fillText("$93.00", 440, y);

      y += 28;
      ctx.textAlign = 'left';
      ctx.fillText("Tax (8.5%):", 40, y);
      ctx.textAlign = 'right';
      ctx.fillText("$7.91", 440, y);

      y += 28;
      ctx.textAlign = 'left';
      ctx.fillText("Tip (18%):", 40, y);
      ctx.textAlign = 'right';
      ctx.fillText("$16.74", 440, y);

      y += 35;
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'left';
      ctx.fillText("TOTAL CHARGED:", 40, y);
      ctx.textAlign = 'right';
      ctx.fillText("$117.65", 440, y);

      y += 45;
      ctx.font = 'italic 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText("Paid by: Alex Rivera via Visa ending 4912", 240, y);
      ctx.fillText("Guests: Alex, Sam, Taylor", 240, y + 25);
      ctx.fillText("Thank you for dining with us!", 240, y + 55);
    } else if (type === 'chat') {
      canvas.width = 480;
      canvas.height = 600;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Chat header
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, canvas.width, 70);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText("Tahoe Cabin Crew (4)", 30, 42);

      // Chat bubbles
      const messages = [
        { sender: "Sarah", text: "Hey team! I just booked the Tahoe Lake cabin for $640 total. Paid on my card.", bg: '#334155', color: '#fff', y: 90 },
        { sender: "Mike", text: "Got the groceries from Costco: $185.20! Ready for the weekend bbq 🥩", bg: '#334155', color: '#fff', y: 190 },
        { sender: "Elena", text: "Filled up both SUVs with gas: $92.50. Let's split everything equally between Sarah, Mike, Elena, and David!", bg: '#334155', color: '#fff', y: 280 },
        { sender: "David", text: "Awesome! I bought park passes for $40. Let's tally it up on FareShare.", bg: '#059669', color: '#fff', y: 390 },
      ];

      messages.forEach((msg) => {
        ctx.fillStyle = msg.bg;
        ctx.beginPath();
        ctx.roundRect(25, msg.y, 430, 75, 14);
        ctx.fill();

        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(msg.sender, 45, msg.y + 24);

        ctx.fillStyle = msg.color;
        ctx.font = '14px sans-serif';
        // Wrap text if needed
        const words = msg.text.split(' ');
        let line = '';
        let lineY = msg.y + 45;
        for (let n = 0; n < words.length; n++) {
          const testLine = line + words[n] + ' ';
          if (ctx.measureText(testLine).width > 390 && n > 0) {
            ctx.fillText(line, 45, lineY);
            line = words[n] + ' ';
            lineY += 20;
          } else {
            line = testLine;
          }
        }
        ctx.fillText(line, 45, lineY);
      });
    } else {
      // Ledger / Table
      canvas.width = 480;
      canvas.height = 520;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#0284c7';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText("APARTMENT 4B - SHARED BILLS", 30, 45);

      ctx.fillStyle = '#64748b';
      ctx.font = '13px sans-serif';
      ctx.fillText("Roommates: Jordan, Liam, Maya", 30, 70);

      // Table Header
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(25, 95, 430, 36);
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText("EXPENSE", 40, 118);
      ctx.fillText("PAID BY", 190, 118);
      ctx.fillText("AMOUNT", 300, 118);
      ctx.fillText("SPLIT", 390, 118);

      const rows = [
        { desc: "High-Speed WiFi", payer: "Jordan", amount: "$85.00", split: "All 3" },
        { desc: "Electric & Power", payer: "Liam", amount: "$142.50", split: "All 3" },
        { desc: "Cleaning Supplies", payer: "Maya", amount: "$38.00", split: "All 3" },
        { desc: "Water & Trash", payer: "Jordan", amount: "$64.00", split: "All 3" },
      ];

      let rowY = 160;
      rows.forEach((r, i) => {
        if (i % 2 === 1) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(25, rowY - 22, 430, 34);
        }
        ctx.fillStyle = '#1e293b';
        ctx.font = '14px sans-serif';
        ctx.fillText(r.desc, 40, rowY);
        ctx.fillText(r.payer, 190, rowY);
        ctx.fillText(r.amount, 300, rowY);
        ctx.fillText(r.split, 390, rowY);
        rowY += 40;
      });
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    handleProcessImage(dataUrl, 'image/jpeg');
  };

  // -------------------------------------------------------------
  // File Upload Handler
  // -------------------------------------------------------------
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      handleProcessImage(base64, file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  // -------------------------------------------------------------
  // Core AI Extraction & Processing
  // -------------------------------------------------------------
  const handleProcessImage = async (base64Data: string, mime: string) => {
    setImagePreview(base64Data);
    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessNotice(null);
    setProcessingStatus('Analyzing document structure with Gemini Vision...');

    const knownMemberNames = targetGroup
      ? targetGroup.members.map((m) => m.name)
      : [currentUser.name];

    try {
      setTimeout(() => {
        setProcessingStatus('Extracting expenses, line items, and participants...');
      }, 1200);

      const res = await fetch('/api/gemini/extract-image-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType: mime,
          hint: hint !== 'auto' ? hint : undefined,
          knownMembers: knownMemberNames,
          currentGroupName: targetGroup?.name,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}: Failed to extract image data`);
      }

      const result: ImageExtractionResult = await res.json();
      setExtractedResult(result);

      // Initialize Group State
      if (result.groupData?.name) {
        setNewGroupName(result.groupData.name);
      } else if (result.expenses[0]?.title) {
        setNewGroupName(`${result.expenses[0].title} Group`);
      } else {
        setNewGroupName('Shared Expenses');
      }

      if (result.groupData?.category) {
        setNewGroupCategory(result.groupData.category);
      }
      if (result.groupData?.currency) {
        setNewGroupCurrency(result.groupData.currency);
      }

      // Initialize Organized Members
      const membersMap = new Map<string, ExtractedMember>();

      // 1. Current user
      membersMap.set(currentUser.name.toLowerCase(), {
        name: currentUser.name,
        email: currentUser.email,
        phone: currentUser.phone,
      });

      // 2. Extracted group members
      if (result.groupData?.members && Array.isArray(result.groupData.members)) {
        result.groupData.members.forEach((m) => {
          if (m.name && !membersMap.has(m.name.toLowerCase())) {
            membersMap.set(m.name.toLowerCase(), {
              name: m.name.trim(),
              email: m.email?.trim(),
              phone: m.phone?.trim(),
            });
          }
        });
      }

      // 3. Members discovered inside expenses (payers and involved)
      result.expenses.forEach((exp) => {
        if (exp.payerName && !membersMap.has(exp.payerName.toLowerCase())) {
          membersMap.set(exp.payerName.toLowerCase(), { name: exp.payerName.trim() });
        }
        if (Array.isArray(exp.involvedMembers)) {
          exp.involvedMembers.forEach((inv) => {
            if (inv && !membersMap.has(inv.toLowerCase())) {
              membersMap.set(inv.toLowerCase(), { name: inv.trim() });
            }
          });
        }
      });

      // If existing group chosen, merge existing group members
      if (targetGroup) {
        targetGroup.members.forEach((m) => {
          if (!membersMap.has(m.name.toLowerCase())) {
            membersMap.set(m.name.toLowerCase(), {
              name: m.name,
              email: m.email,
              phone: m.phone,
            });
          }
        });
      }

      const allMembers = Array.from(membersMap.values());
      setOrganizedMembers(allMembers);

      // Initialize Organized Expenses with internal IDs and selection flags
      const initialExpenses: ExtractedExpense[] = result.expenses.map((exp, idx) => ({
        id: `ext_exp_${Date.now()}_${idx}`,
        title: exp.title || 'Untitled Expense',
        amount: typeof exp.amount === 'number' ? exp.amount : parseFloat(String(exp.amount)) || 0,
        currency: exp.currency || result.groupData?.currency || '$',
        category: (exp.category as ExpenseCategory) || 'Food & Drink',
        date: exp.date || new Date().toISOString().split('T')[0],
        payerName: exp.payerName || currentUser.name,
        involvedMembers:
          Array.isArray(exp.involvedMembers) && exp.involvedMembers.length > 0
            ? exp.involvedMembers
            : allMembers.map((m) => m.name),
        splitType: exp.splitType || 'equal',
        notes: exp.notes || '',
        items: exp.items || [],
        selected: true,
      }));

      setOrganizedExpenses(initialExpenses);
      if (initialExpenses.length > 0) {
        setExpandedExpenseId(initialExpenses[0].id);
      }

      // If document looks primarily like a group chat or roster, default to "new" group
      if (
        result.detectedType === 'group_roster' ||
        (result.detectedType === 'mixed_group_and_expenses' && groups.length === 0)
      ) {
        setTargetMode('new');
      }
    } catch (err: any) {
      console.error('Extraction error:', err);
      setErrorMessage(err?.message || 'Failed to extract data from image. Please try again.');
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  // -------------------------------------------------------------
  // Organization / Cleaning Helpers
  // -------------------------------------------------------------
  const handleAddMember = () => {
    const clean = newMemberInput.trim();
    if (!clean) return;
    if (organizedMembers.some((m) => m.name.toLowerCase() === clean.toLowerCase())) {
      setNewMemberInput('');
      return;
    }
    const updated = [...organizedMembers, { name: clean }];
    setOrganizedMembers(updated);
    setNewMemberInput('');

    // Also add to involved in all selected expenses
    setOrganizedExpenses((prev) =>
      prev.map((exp) => ({
        ...exp,
        involvedMembers: [...exp.involvedMembers, clean],
      }))
    );
  };

  const handleRemoveMember = (nameToRemove: string) => {
    if (nameToRemove.toLowerCase() === currentUser.name.toLowerCase()) return;
    setOrganizedMembers((prev) => prev.filter((m) => m.name !== nameToRemove));
    setOrganizedExpenses((prev) =>
      prev.map((exp) => ({
        ...exp,
        payerName: exp.payerName === nameToRemove ? currentUser.name : exp.payerName,
        involvedMembers: exp.involvedMembers.filter((m) => m !== nameToRemove),
      }))
    );
  };

  const handleToggleExpenseSelection = (id: string) => {
    setOrganizedExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, selected: !e.selected } : e))
    );
  };

  const handleSelectAll = (select: boolean) => {
    setOrganizedExpenses((prev) => prev.map((e) => ({ ...e, selected: select })));
  };

  const handleCleanAndStandardize = () => {
    setOrganizedExpenses((prev) =>
      prev.map((e) => {
        // Clean title: capitalize each word, trim excess whitespace
        const cleanTitle = e.title
          .trim()
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
        return {
          ...e,
          title: cleanTitle,
          amount: Math.round(e.amount * 100) / 100,
        };
      })
    );
  };

  const handleUpdateExpenseField = (
    id: string,
    field: keyof ExtractedExpense,
    value: any
  ) => {
    setOrganizedExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, [field]: value } : e))
    );
  };

  const handleToggleInvolvedMember = (expenseId: string, memberName: string) => {
    setOrganizedExpenses((prev) =>
      prev.map((exp) => {
        if (exp.id !== expenseId) return exp;
        const exists = exp.involvedMembers.includes(memberName);
        let updated: string[];
        if (exists) {
          if (exp.involvedMembers.length <= 1) return exp; // at least 1 must split
          updated = exp.involvedMembers.filter((m) => m !== memberName);
        } else {
          updated = [...exp.involvedMembers, memberName];
        }
        return { ...exp, involvedMembers: updated };
      })
    );
  };

  const handleAddNewExpenseCard = () => {
    const newExp: ExtractedExpense = {
      id: `manual_exp_${Date.now()}`,
      title: 'New Expense',
      amount: 0,
      currency: targetGroup?.currency || '$',
      category: 'Food & Drink',
      date: new Date().toISOString().split('T')[0],
      payerName: currentUser.name,
      involvedMembers: organizedMembers.map((m) => m.name),
      splitType: 'equal',
      selected: true,
    };
    setOrganizedExpenses((prev) => [...prev, newExp]);
    setExpandedExpenseId(newExp.id);
  };

  const handleDeleteExpenseCard = (id: string) => {
    setOrganizedExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  // Selected totals
  const selectedExpenses = organizedExpenses.filter((e) => e.selected);
  const totalSelectedAmount = selectedExpenses.reduce((acc, curr) => acc + (curr.amount || 0), 0);

  // -------------------------------------------------------------
  // Apply & Update Data in the App
  // -------------------------------------------------------------
  const handleApplyAndUpdate = () => {
    if (selectedExpenses.length === 0 && targetMode === 'existing') {
      setErrorMessage('Please select at least one expense to import.');
      return;
    }

    try {
      let finalGroupId = selectedGroupId;
      let finalGroup = targetGroup;
      let allGroupMembers: Member[] = [];

      // 1. HANDLE GROUP (Create new or update existing)
      if (targetMode === 'new' || !finalGroup) {
        const generatedGroupId = `grp_${Date.now()}`;
        const newMembers: Member[] = organizedMembers.map((m, idx) => ({
          id:
            m.name.toLowerCase() === currentUser.name.toLowerCase()
              ? currentUser.id
              : `usr_${Date.now()}_${idx}`,
          name: m.name,
          email: m.email,
          phone: m.phone,
          isCurrentUser: m.name.toLowerCase() === currentUser.name.toLowerCase(),
        }));

        const createdGroup: Group = {
          id: generatedGroupId,
          name: newGroupName.trim() || 'Imported Group',
          category: newGroupCategory,
          currency: newGroupCurrency || '$',
          members: newMembers,
          createdAt: new Date().toISOString(),
          inviteCode: `INV-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        };

        const existingGroups = StorageService.getGroups();
        StorageService.saveGroups([createdGroup, ...existingGroups]);
        StorageService.setActiveGroupId(createdGroup.id);
        finalGroupId = createdGroup.id;
        finalGroup = createdGroup;
        allGroupMembers = newMembers;
      } else {
        // Existing Group: Add any new discovered members
        const existingMembersMap = new Map<string, Member>();
        finalGroup.members.forEach((m) => existingMembersMap.set(m.name.toLowerCase(), m));

        let membersAdded = false;
        const updatedMembers = [...finalGroup.members];

        organizedMembers.forEach((m, idx) => {
          if (!existingMembersMap.has(m.name.toLowerCase())) {
            const added: Member = {
              id: `usr_${Date.now()}_${idx}`,
              name: m.name,
              email: m.email,
              phone: m.phone,
            };
            updatedMembers.push(added);
            existingMembersMap.set(m.name.toLowerCase(), added);
            membersAdded = true;
          }
        });

        if (membersAdded) {
          finalGroup = { ...finalGroup, members: updatedMembers };
          const allGroups = StorageService.getGroups().map((g) =>
            g.id === finalGroup!.id ? finalGroup! : g
          );
          StorageService.saveGroups(allGroups);
        }
        allGroupMembers = finalGroup.members;
      }

      // 2. CONVERT EXTRACTED EXPENSES TO REAL APP EXPENSES
      const memberNameToId = new Map<string, string>();
      allGroupMembers.forEach((m) => {
        memberNameToId.set(m.name.toLowerCase(), m.id);
      });

      const newAppExpenses: Expense[] = selectedExpenses.map((exp, idx) => {
        // Resolve Payer ID
        let resolvedPayerId = currentUser.id;
        const payerKey = exp.payerName.toLowerCase();
        if (memberNameToId.has(payerKey)) {
          resolvedPayerId = memberNameToId.get(payerKey)!;
        }

        // Resolve Split Participants
        const involvedIds: string[] = [];
        exp.involvedMembers.forEach((name) => {
          const id = memberNameToId.get(name.toLowerCase());
          if (id && !involvedIds.includes(id)) {
            involvedIds.push(id);
          }
        });

        if (involvedIds.length === 0) {
          involvedIds.push(resolvedPayerId);
        }

        // Calculate Splits
        const perPerson = exp.amount / involvedIds.length;
        const splits: SplitDetail[] = involvedIds.map((memberId) => ({
          memberId,
          amount: Math.round(perPerson * 100) / 100,
        }));

        return {
          id: `exp_${Date.now()}_${idx}`,
          groupId: finalGroupId,
          title: exp.title.trim() || 'Imported Expense',
          amount: exp.amount,
          currency: exp.currency || finalGroup?.currency || '$',
          category: exp.category,
          date: exp.date,
          payerId: resolvedPayerId,
          splitType: 'equal',
          splits,
          items: exp.items?.map((item, itemIdx) => ({
            id: `item_${Date.now()}_${itemIdx}`,
            name: item.name,
            price: item.price,
            assignedMemberIds: involvedIds,
          })),
          notes: exp.notes ? `[Imported from Image] ${exp.notes}` : '[Imported from Image]',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      });

      // Save expenses to StorageService
      if (newAppExpenses.length > 0) {
        const existingExpenses = StorageService.getExpenses();
        StorageService.saveExpenses([...newAppExpenses, ...existingExpenses]);
      }

      // Notify parent callbacks
      if (targetMode === 'new' && onGroupCreated && finalGroup) {
        onGroupCreated(finalGroup, newAppExpenses);
      } else if (onExpensesAdded) {
        onExpensesAdded(newAppExpenses, finalGroupId);
      }

      setSuccessNotice(
        `Successfully updated! Added ${newAppExpenses.length} expense(s) to "${finalGroup.name}".`
      );

      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err: any) {
      console.error('Failed to update app with extracted data:', err);
      setErrorMessage(err?.message || 'Failed to update app data.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-3xl border border-black/[0.08] dark:border-white/[0.08] shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 transition-colors">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold">AI Image Extractor & Organizer</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  Multimodal
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Extract receipts, group chats, bills, or rosters — clean, organize, and update the app.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-9 h-9 rounded-full bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
          {/* Error Message */}
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Success Message */}
          {successNotice && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2.5 font-medium">
              <Check className="w-4 h-4 shrink-0" />
              <span>{successNotice}</span>
            </div>
          )}

          {/* SECTION 1: UPLOAD & INPUT (Shown when no result yet or user wants to re-upload) */}
          {!extractedResult && !isProcessing && (
            <div className="space-y-4">
              {/* Hint Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  <span>
                    Document Type ·{' '}
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {hint === 'auto'
                        ? 'Auto Detect'
                        : hint === 'receipt'
                        ? 'Receipt / Invoice'
                        : hint === 'group_chat'
                        ? 'Group Chat'
                        : hint === 'ledger'
                        ? 'Split Ledger'
                        : 'Member Roster'}
                    </span>
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'auto', label: 'Auto Detect', icon: Sparkles },
                    { id: 'receipt', label: 'Receipt / Invoice', icon: Receipt },
                    { id: 'group_chat', label: 'Group Chat Screenshot', icon: MessageSquare },
                    { id: 'ledger', label: 'Split Ledger / Table', icon: FileSpreadsheet },
                    { id: 'roster', label: 'Group Member Roster', icon: Users },
                  ].map((item) => {
                    const HintIcon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHint(item.id)}
                        aria-label={item.label}
                        title={item.label}
                        className={`w-10 h-10 rounded-xl border transition cursor-pointer flex items-center justify-center ${
                          hint === item.id
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                            : 'bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.08] dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:border-black/[0.15]'
                        }`}
                      >
                        <HintIcon className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Drag and Drop Zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="p-8 sm:p-10 rounded-3xl border-2 border-dashed border-emerald-500/30 hover:border-emerald-500/60 bg-emerald-50/20 dark:bg-emerald-950/10 transition flex flex-col items-center justify-center text-center cursor-pointer group"
              >
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <Upload className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Drop image here or click to browse
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                  Upload a photo of a restaurant receipt, grocery bill, WhatsApp group chat, or handwritten expense ledger.
                </p>

                <div className="flex items-center gap-3 mt-4">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      cameraInputRef.current?.click();
                    }}
                    aria-label="Take Photo"
                    title="Take Photo"
                    className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.1] dark:border-white/[0.1] text-emerald-600 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-750 flex items-center justify-center shadow-xs cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                  </button>

                  <span className="text-[11px] text-slate-400">Supports PNG, JPG, WEBP</span>
                </div>
              </div>

              {/* Hidden File Inputs */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileUpload}
                className="hidden"
              />

              {/* Preset Sample Quick-Test Buttons */}
              <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Or Test Instantly with Sample Images</span>
                  </span>
                  <span className="text-[10px] text-slate-400">1-click test</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => generateSampleImage('receipt')}
                    aria-label="Test Sample Italian Bistro Receipt ($117.65)"
                    title="Italian Bistro Receipt — $117.65 itemized check, tax, tip & 3 diners"
                    className="min-h-[48px] p-3 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.06] hover:border-emerald-500/40 flex items-center justify-center transition cursor-pointer"
                  >
                    <Receipt className="w-5 h-5 text-emerald-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => generateSampleImage('chat')}
                    aria-label="Test Sample Tahoe Trip Chat"
                    title="Tahoe Trip Chat — Cabin, groceries, gas split among 4 friends"
                    className="min-h-[48px] p-3 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.06] hover:border-emerald-500/40 flex items-center justify-center transition cursor-pointer"
                  >
                    <MessageSquare className="w-5 h-5 text-blue-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => generateSampleImage('ledger')}
                    aria-label="Test Sample Apartment 4B Ledger"
                    title="Apartment 4B Ledger — Monthly utilities table: WiFi, power, water"
                    className="min-h-[48px] p-3 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.06] hover:border-emerald-500/40 flex items-center justify-center transition cursor-pointer"
                  >
                    <FileSpreadsheet className="w-5 h-5 text-purple-500" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: PROCESSING STATE */}
          {isProcessing && (
            <div className="py-14 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
                <Sparkles className="w-6 h-6 text-emerald-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Reading & Organizing Image Data
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 animate-pulse">
                  {processingStatus || 'Gemini Vision is parsing text, numbers, and participants...'}
                </p>
              </div>
              {imagePreview && (
                <div className="w-24 h-24 rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 shadow-sm opacity-60">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: ORGANIZED REVIEW & CLEANING WORKSPACE */}
          {extractedResult && !isProcessing && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Top Banner: Detection Summary & Action to Re-upload */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-cyan-500/10 border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {extractedResult.summary || 'Extraction Complete'}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        {extractedResult.detectedType.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Review, clean, or add details below. When ready, click "Apply & Update Data in App".
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {imagePreview && (
                    <button
                      type="button"
                      onClick={() => setShowImageZoom(!showImageZoom)}
                      aria-label={showImageZoom ? 'Hide Original Image' : 'View Original Image'}
                      title={showImageZoom ? 'Hide Image' : 'View Image'}
                      className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-emerald-500 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer transition"
                    >
                      {showImageZoom ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setExtractedResult(null);
                      setImagePreview(null);
                    }}
                    aria-label="Upload New Image"
                    title="Upload New Image"
                    className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] text-slate-600 dark:text-slate-400 flex items-center justify-center cursor-pointer transition"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Expandable Image Inspection Box */}
              {showImageZoom && imagePreview && (
                <div className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/[0.08] dark:border-white/[0.08] space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>Original Uploaded Document</span>
                    <button
                      type="button"
                      onClick={() => setShowImageZoom(false)}
                      aria-label="Close image preview"
                      title="Close"
                      className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-auto rounded-xl border border-black/10 dark:border-white/10 flex justify-center bg-black/20 p-2">
                    <img
                      src={imagePreview}
                      alt="Uploaded original"
                      className="max-h-64 object-contain rounded-lg shadow-sm"
                    />
                  </div>
                </div>
              )}

              {/* STEP 1: DESTINATION GROUP SELECTION */}
              <div className="p-4 sm:p-5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-emerald-500" />
                    <span>1. Target Group · {targetMode === 'existing' ? 'Existing' : 'New Group'}</span>
                  </h4>

                  {/* Mode Toggle */}
                  <div className="p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTargetMode('existing')}
                      aria-label="Import to Existing Group"
                      title="Existing Group"
                      className={`w-9 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
                        targetMode === 'existing'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <FolderOpen className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetMode('new')}
                      aria-label="Create New Group"
                      title="Create New Group"
                      className={`w-9 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
                        targetMode === 'new'
                          ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <FolderPlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {targetMode === 'existing' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Choose which group to add these expenses & members into:
                    </label>
                    <div className="relative">
                      <select
                        value={selectedGroupId}
                        onChange={(e) => setSelectedGroupId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.1] dark:border-white/[0.1] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 appearance-none font-medium pr-10 cursor-pointer"
                      >
                        {groups.map((grp) => (
                          <option key={grp.id} value={grp.id}>
                            {grp.name} ({grp.members.length} members • {grp.currency})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        New Group Name *
                      </label>
                      <input
                        type="text"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        placeholder="e.g. Tahoe Weekend Cabin"
                        className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.1] dark:border-white/[0.1] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Category
                      </label>
                      <select
                        value={newGroupCategory}
                        onChange={(e) => setNewGroupCategory(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.1] dark:border-white/[0.1] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      >
                        {['Trip', 'Home', 'Couple', 'Project', 'Event', 'Other'].map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 2: ORGANIZED MEMBERS SECTION */}
              <div className="p-4 sm:p-5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-emerald-500" />
                      <span>2. Group Members & Participants ({organizedMembers.length})</span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Extracted from payers, participants, or chat authors. You can add or adjust names.
                    </p>
                  </div>
                </div>

                {/* Member Pills */}
                <div className="flex flex-wrap gap-2 items-center">
                  {organizedMembers.map((m) => {
                    const isSelf = m.name.toLowerCase() === currentUser.name.toLowerCase();
                    return (
                      <span
                        key={m.name}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
                          isSelf
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold'
                            : 'bg-white dark:bg-slate-800 border-black/[0.08] dark:border-white/[0.08] text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full bg-gradient-to-tr ${getAvatarGradient(
                            m.name
                          )} flex items-center justify-center text-white text-[9px] font-bold`}
                        >
                          {m.name.charAt(0).toUpperCase()}
                        </span>
                        <span>{m.name}</span>
                        {isSelf && <span className="text-[10px] opacity-75">(You)</span>}
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m.name)}
                            aria-label={`Remove ${m.name}`}
                            title={`Remove ${m.name}`}
                            className="text-slate-400 hover:text-rose-500 transition ml-0.5 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })}

                  {/* Add Member Input */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="+ Add person..."
                      value={newMemberInput}
                      onChange={(e) => setNewMemberInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMember();
                        }
                      }}
                      className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-black/[0.1] dark:border-white/[0.1] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 w-32"
                    />
                    {newMemberInput.trim() && (
                      <button
                        type="button"
                        onClick={handleAddMember}
                        aria-label="Add member"
                        title="Add member"
                        className="w-7 h-7 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* STEP 3: ORGANIZED EXPENSES SECTION */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-emerald-500" />
                      <span>3. Extracted Expenses ({organizedExpenses.length})</span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Clean titles, review amounts, categories, and who splits each item.
                    </p>
                  </div>

                  {/* Batch Actions & Summary */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-500/20">
                      {selectedExpenses.length} selected • {formatCurrency(totalSelectedAmount, '$')}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectAll(selectedExpenses.length !== organizedExpenses.length)}
                      aria-label={selectedExpenses.length === organizedExpenses.length ? 'Deselect All' : 'Select All'}
                      title={selectedExpenses.length === organizedExpenses.length ? 'Deselect All' : 'Select All'}
                      className="w-8 h-8 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition"
                    >
                      <CheckCheck className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCleanAndStandardize}
                      aria-label="Clean and standardize titles"
                      title="Auto-capitalize and clean title typos"
                      className="w-8 h-8 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] text-emerald-500 flex items-center justify-center cursor-pointer transition"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Expense Cards List */}
                <div className="space-y-3">
                  {organizedExpenses.map((exp, idx) => {
                    const isExpanded = expandedExpenseId === exp.id;

                    return (
                      <div
                        key={exp.id}
                        className={`rounded-2xl border transition-all ${
                          exp.selected
                            ? 'bg-white dark:bg-slate-800/90 border-black/[0.08] dark:border-white/[0.1] shadow-xs'
                            : 'bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.04] dark:border-white/[0.04] opacity-60'
                        }`}
                      >
                        {/* Expense Card Header */}
                        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {/* Checkbox */}
                            <input
                              type="checkbox"
                              checked={exp.selected}
                              onChange={() => handleToggleExpenseSelection(exp.id)}
                              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                            />

                            {/* Title & Category Quick Edit */}
                            <div className="min-w-0 flex-1">
                              <input
                                type="text"
                                value={exp.title}
                                onChange={(e) => handleUpdateExpenseField(exp.id, 'title', e.target.value)}
                                placeholder="Expense Title"
                                className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-black/[0.1] dark:hover:border-white/[0.2] focus:border-emerald-500 focus:outline-none w-full"
                              />
                              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                <span>Paid by: <strong className="text-slate-700 dark:text-slate-200">{exp.payerName}</strong></span>
                                <span>•</span>
                                <span>Splitting: <strong>{exp.involvedMembers.length} people</strong></span>
                              </div>
                            </div>
                          </div>

                          {/* Right Side: Amount & Expand Toggle */}
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="relative">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                                {exp.currency || '$'}
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={exp.amount}
                                onChange={(e) =>
                                  handleUpdateExpenseField(exp.id, 'amount', parseFloat(e.target.value) || 0)
                                }
                                className="w-24 pl-6 pr-2 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-700/60 border border-black/[0.08] dark:border-white/[0.08] text-xs font-bold text-right text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => setExpandedExpenseId(isExpanded ? null : exp.id)}
                              aria-label={isExpanded ? 'Collapse expense details' : 'Expand expense details'}
                              title={isExpanded ? 'Collapse' : 'Expand'}
                              className="w-8 h-8 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteExpenseCard(exp.id)}
                              aria-label="Delete this expense"
                              title="Delete this expense"
                              className="w-8 h-8 rounded-xl hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 transition flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Expandable Deep Details (Category, Date, Payer, Participants, Line Items) */}
                        {isExpanded && (
                          <div className="p-3.5 sm:p-4 border-t border-black/[0.05] dark:border-white/[0.05] bg-black/[0.01] dark:bg-white/[0.01] space-y-3 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              {/* Category */}
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                                  Category
                                </label>
                                <select
                                  value={exp.category}
                                  onChange={(e) =>
                                    handleUpdateExpenseField(exp.id, 'category', e.target.value as ExpenseCategory)
                                  }
                                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs"
                                >
                                  {CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {cat}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {/* Date */}
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                                  Date
                                </label>
                                <input
                                  type="date"
                                  value={exp.date}
                                  onChange={(e) => handleUpdateExpenseField(exp.id, 'date', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs"
                                />
                              </div>

                              {/* Paid By */}
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                                  Paid By
                                </label>
                                <select
                                  value={exp.payerName}
                                  onChange={(e) => handleUpdateExpenseField(exp.id, 'payerName', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold"
                                >
                                  {organizedMembers.map((m) => (
                                    <option key={m.name} value={m.name}>
                                      {m.name} {m.name.toLowerCase() === currentUser.name.toLowerCase() ? '(You)' : ''}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {/* Split With Members Chips */}
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                  Split Among (Click to include/exclude):
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateExpenseField(
                                      exp.id,
                                      'involvedMembers',
                                      organizedMembers.map((m) => m.name)
                                    )
                                  }
                                  aria-label="Select all members"
                                  title="Select all members"
                                  className="w-7 h-7 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition cursor-pointer"
                                >
                                  <CheckCheck className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex flex-wrap gap-1.5">
                                {organizedMembers.map((m) => {
                                  const isChecked = exp.involvedMembers.includes(m.name);
                                  return (
                                    <label
                                      key={m.name}
                                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer flex items-center gap-1 select-none ${
                                        isChecked
                                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-semibold'
                                          : 'bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.06] text-slate-400'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => handleToggleInvolvedMember(exp.id, m.name)}
                                        className="sr-only"
                                      />
                                      {isChecked ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                                      <span>{m.name}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Line Items (if present) */}
                            {exp.items && exp.items.length > 0 && (
                              <div className="pt-2 border-t border-black/[0.04] dark:border-white/[0.04]">
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                                  Detected Line Items ({exp.items.length}):
                                </span>
                                <div className="space-y-1">
                                  {exp.items.map((item, iIdx) => (
                                    <div
                                      key={iIdx}
                                      className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 p-1 rounded bg-black/[0.02] dark:bg-white/[0.02]"
                                    >
                                      <span>
                                        {item.quantity && item.quantity > 1 ? `${item.quantity}x ` : ''}
                                        {item.name}
                                      </span>
                                      <span className="font-mono font-semibold">
                                        {formatCurrency(item.price, exp.currency || '$')}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Extra Notes */}
                            <div>
                              <input
                                type="text"
                                value={exp.notes || ''}
                                onChange={(e) => handleUpdateExpenseField(exp.id, 'notes', e.target.value)}
                                placeholder="Optional reference notes or context..."
                                className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-[11px] text-slate-600 dark:text-slate-300"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add Expense Card Button */}
                <button
                  type="button"
                  onClick={handleAddNewExpenseCard}
                  aria-label="Add Another Expense Manually"
                  title="Add Another Expense Manually"
                  className="w-full min-h-[42px] py-2.5 rounded-2xl border border-dashed border-black/[0.15] dark:border-white/[0.15] hover:border-emerald-500/50 hover:bg-emerald-50/10 text-emerald-500 flex items-center justify-center transition cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer / Primary Action Bar */}
        <div className="p-4 sm:p-5 border-t border-black/[0.06] dark:border-white/[0.06] bg-slate-50/70 dark:bg-slate-850 flex items-center justify-between gap-3">
          <div>
            {extractedResult && (
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {selectedExpenses.length} expense(s) selected • Total: {formatCurrency(totalSelectedAmount, '$')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cancel"
              title="Cancel"
              className="w-11 h-11 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {extractedResult && (
              <button
                type="button"
                onClick={handleApplyAndUpdate}
                aria-label={
                  targetMode === 'new'
                    ? `Create Group & Import (${selectedExpenses.length})`
                    : `Apply & Update App (${selectedExpenses.length})`
                }
                title={
                  targetMode === 'new'
                    ? `Create Group & Import (${selectedExpenses.length})`
                    : `Apply & Update App (${selectedExpenses.length})`
                }
                className="w-11 h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition cursor-pointer flex items-center justify-center"
              >
                <Check className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
