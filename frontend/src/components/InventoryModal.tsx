import React from 'react';
import { X, Box, Shield, Trash2, CheckCircle2, Sparkles } from 'lucide-react';
import { GRADE_META, SLOT_LABELS } from '../data/items';
import { useGameStore } from '../store/useGameStore';
import { EquipItem, EquipSlot } from '../types/game';

const SLOTS: EquipSlot[] = ['weapon', 'top', 'bottom', 'accessory'];

const ItemCard: React.FC<{
  item: EquipItem;
  isEquipped: boolean;
  onPrimary: () => void;
  onCube: () => void;
  onSell?: () => void;
}> = ({ item, isEquipped, onPrimary, onCube, onSell }) => {
  const gm = GRADE_META[item.grade];

  return (
    <div
      className="p-3 rounded-xl bg-slate-950/85 border flex flex-col justify-between gap-2 transition hover:brightness-110"
      style={{ borderColor: gm.border, boxShadow: gm.glow }}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-black"
                style={{ backgroundColor: gm.bg, color: gm.color }}
              >
                {gm.label}
              </span>
              <span className="text-[10px] text-slate-400">{SLOT_LABELS[item.slot]}</span>
            </div>
            <div className="text-sm font-bold text-white mt-1">{item.name}</div>
          </div>
          {isEquipped && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
              장착중
            </span>
          )}
        </div>

        <div className="mt-1.5 text-[11px] text-slate-300 flex flex-wrap gap-2">
          <span>공격력 +{item.baseAtk}</span>
          <span>주스탯 +{item.baseMainStat}</span>
          <span>HP +{item.baseHp}</span>
        </div>

        {/* 3 Potential Lines */}
        <div className="mt-2 pt-2 border-t border-slate-800 flex flex-col gap-1">
          {item.potentials.map((pot, idx) => (
            <div
              key={idx}
              className={`text-xs flex items-center justify-between ${
                pot.isPrime ? 'text-amber-300 font-bold' : 'text-slate-300'
              }`}
            >
              <span>
                {pot.isPrime ? '★ ' : '· '}
                {pot.label}
              </span>
              {pot.isPrime && (
                <span className="text-[9px] px-1 rounded bg-amber-400/20 text-amber-300">유효</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="pt-2 border-t border-slate-800/80 flex items-center gap-1.5">
        <button
          onClick={onPrimary}
          className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
        >
          {isEquipped ? '해제' : '장착'}
        </button>
        <button
          onClick={onCube}
          className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-purple-600/80 hover:bg-purple-500 text-white flex items-center justify-center gap-1 cursor-pointer"
        >
          <Box className="w-3.5 h-3.5" />
          큐브
        </button>
        {!isEquipped && onSell && (
          <button
            onClick={onSell}
            className="p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-500/30 cursor-pointer"
            title="상점에 판매"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

export const InventoryModal: React.FC = () => {
  const {
    equipped,
    inventory,
    gold,
    cubes,
    equipItem,
    unequipSlot,
    sellItem,
    openCubeForItem,
    setActiveModal,
  } = useGameStore();

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950/85 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-emerald-400" />
            <h2 className="font-game text-lg text-white">장비 창 &amp; 인벤토리</h2>
            <span className="text-xs text-amber-300 font-bold">골드: {gold.toLocaleString()} G</span>
            <span className="text-xs text-fuchsia-300 font-bold">혜자 큐브: {cubes}개</span>
          </div>
          <button
            onClick={() => setActiveModal(null)}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-5">
          {/* 4 Equipment Slots */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2.5">
              장착 중인 장비 (무기 / 상의 / 하의 / 장신구)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {SLOTS.map((slot) => {
                const item = equipped[slot];
                if (!item) {
                  return (
                    <div
                      key={slot}
                      className="p-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 flex flex-col items-center justify-center text-slate-500 min-h-[160px]"
                    >
                      <span className="text-xs font-bold">{SLOT_LABELS[slot]} 슬롯</span>
                      <span className="text-[11px] mt-1">비어 있음</span>
                    </div>
                  );
                }
                return (
                  <ItemCard
                    key={slot}
                    item={item}
                    isEquipped={true}
                    onPrimary={() => unequipSlot(slot)}
                    onCube={() => openCubeForItem(item.uid)}
                  />
                );
              })}
            </div>
          </div>

          {/* Inventory Grid */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
                보유 장비 인벤토리 ({inventory.length}개)
              </h3>
              <span className="text-[11px] text-slate-400">
                사냥터·보스 몬스터를 잡으면 에픽~레전드리 장비가 드랍됩니다!
              </span>
            </div>

            {inventory.length === 0 ? (
              <div className="p-8 rounded-xl bg-slate-950/50 border border-slate-800 text-center text-sm text-slate-400">
                인벤토리에 보관된 장비가 없습니다. 초원/심연/보스 던전에서 몬스터를 처치해 장비를 획득하세요!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {inventory.map((item) => (
                  <ItemCard
                    key={item.uid}
                    item={item}
                    isEquipped={false}
                    onPrimary={() => equipItem(item.uid)}
                    onCube={() => openCubeForItem(item.uid)}
                    onSell={() => sellItem(item.uid)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
