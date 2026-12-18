import React from 'react';
import { X } from 'lucide-react';

const POCKET_RULES = [
  {
    title: '1. Vạch biên đánh đôi',
    desc: 'Giao cầu: tính vạch ngắn bên trong (hẹp ngang, ngắn sâu). Sau khi đỡ giao: tính toàn bộ vạch ngoài cùng của sân đôi.',
  },
  {
    title: '2. Chạm lưới & lỗi vợt',
    desc: 'Vợt hoặc người chạm lưới khi cầu còn trong cuộc → mất điểm. Cầu chạm mép trên lưới bay qua vẫn hợp lệ.',
  },
  {
    title: '3. Cầu chạm trần / đèn',
    desc: 'Giải nội bộ: nếu cầu bay chạm trần nhà thi đấu hoặc giàn đèn → hô "Đánh lại (Let)" pha đó.',
  },
  {
    title: '4. Đổi bên sân',
    desc: 'Tất cả các trận đánh 1 ván chạm 21: khi có đội chạm 11 điểm thì hai đội đổi bên sân.',
  },
  {
    title: '5. Luật chạm 21 & hòa điểm (Deuce)',
    desc: 'Toàn bộ 15 trận (kể cả Bán kết & Chung kết) đều đánh 1 ván chạm 21, cách 2 điểm để thắng và không giới hạn điểm tối đa.',
  },
];

export const PocketRulesModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1F3A]/70 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] bg-white rounded-t-[20px] p-4 pb-6 max-h-[82vh] overflow-y-auto text-[#0B1F3A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-[16px] font-black">Luật bỏ túi FWB Open 2026</h3>
            <p className="text-[12px] text-[#50647B]">5 quy tắc nhanh dùng ngoài sân</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full bg-[#F0F4F8] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          {POCKET_RULES.map((rule) => (
            <div
              key={rule.title}
              className="rounded-[11px] bg-[#F5F8FB] border border-[#DCE5EF] p-3"
            >
              <div className="text-[13px] font-extrabold text-[#0B1F3A]">{rule.title}</div>
              <p className="text-[12px] text-[#50647B] mt-1 leading-relaxed">{rule.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
