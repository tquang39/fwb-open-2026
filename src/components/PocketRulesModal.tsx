import React from 'react';
import { ModalSheet } from './ModalSheet';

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
    title: '5. Luật chạm 21 & hòa điểm',
    desc: 'Toàn bộ 15 trận (kể cả Bán kết & Chung kết) đều đánh 1 ván chạm 21, cách 2 điểm để thắng và không giới hạn điểm tối đa.',
  },
];

export const PocketRulesModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Luật bỏ túi FWB Open 2026"
      subtitle="5 quy tắc nhanh dùng ngoài sân"
    >
      <div className="flex flex-col gap-2.5">
        {POCKET_RULES.map((rule) => (
          <div
            key={rule.title}
            className="rounded-control bg-surface-subtle border border-border p-3"
          >
            <div className="text-[13px] font-extrabold text-ink">{rule.title}</div>
            <p className="text-[12px] text-ink-muted mt-1 leading-relaxed">{rule.desc}</p>
          </div>
        ))}
      </div>
    </ModalSheet>
  );
};
