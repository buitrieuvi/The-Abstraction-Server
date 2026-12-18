export type PinComment = {
  id: string
  author: string
  text: string
  createdAt: string
}

export type Pin = {
  id: string
  image: string
  title: string
  description: string
  creator: string
  creatorHandle: string
  avatar: string
  category: string
  boardId: string
  likes: number
  isLiked?: boolean
  isSaved: boolean
  comments: PinComment[]
  createdAt: string
}

export type Board = {
  id: string
  name: string
  description: string
  category: string
  color: string
}

export const defaultBoards: Board[] = [
  { id: 'interiors', name: 'Không gian sống', description: 'Những góc nhà muốn trở về', category: 'Nội thất', color: '#8e9b74' },
  { id: 'slow-living', name: 'Một nhịp sống chậm', description: 'Những điều nhỏ làm ngày đẹp hơn', category: 'Lifestyle', color: '#b8775f' },
  { id: 'visual-notes', name: 'Ghi chú thị giác', description: 'Màu sắc, hình khối và cảm hứng', category: 'Thiết kế', color: '#777292' },
]

const avatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80'
const creators = [
  { name: 'Minh Anh', handle: 'minhanh.studio', avatar },
  { name: 'Linh Trần', handle: 'linh.tran', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80' },
  { name: 'Mộc Studio', handle: 'moc.studio', avatar: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=120&h=120&q=80' },
  { name: 'An Nhiên', handle: 'annhien.jpg', avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=120&h=120&q=80' },
]

const seed: Array<Omit<Pin, 'id' | 'likes' | 'isSaved' | 'comments' | 'createdAt'>> = [
  { image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=88', title: 'Một góc nhà thật yên', description: 'Ánh sáng buổi chiều luôn làm mọi thứ dịu dàng hơn.', creator: creators[0].name, creatorHandle: creators[0].handle, avatar: creators[0].avatar, category: 'Nội thất', boardId: 'interiors' },
  { image: 'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=900&q=88', title: 'Những trang sách và nắng', description: 'Sunday morning, no plans.', creator: creators[1].name, creatorHandle: creators[1].handle, avatar: creators[1].avatar, category: 'Lifestyle', boardId: 'slow-living' },
  { image: 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=88', title: 'Hình khối trong kiến trúc', description: 'Đường nét tối giản cho một buổi triển lãm nhỏ.', creator: creators[2].name, creatorHandle: creators[2].handle, avatar: creators[2].avatar, category: 'Kiến trúc', boardId: 'visual-notes' },
  { image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=88', title: 'Nội thất gỗ và màu đất', description: 'Vật liệu tự nhiên, ánh sáng mềm, một chút xanh.', creator: creators[3].name, creatorHandle: creators[3].handle, avatar: creators[3].avatar, category: 'Nội thất', boardId: 'interiors' },
  { image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=900&q=88', title: 'Bàn làm việc của người vẽ', description: 'Một nơi bừa bộn vừa đủ để ý tưởng được tự do.', creator: creators[2].name, creatorHandle: creators[2].handle, avatar: creators[2].avatar, category: 'Nghệ thuật', boardId: 'visual-notes' },
  { image: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=900&q=88', title: 'Hoa cho một ngày bình thường', description: 'Không cần dịp đặc biệt để mua một bó hoa.', creator: creators[1].name, creatorHandle: creators[1].handle, avatar: creators[1].avatar, category: 'Lifestyle', boardId: 'slow-living' },
  { image: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=88', title: 'Căn phòng với gam màu trầm', description: 'Tông gỗ ấm cùng những đường cong mềm mại.', creator: creators[0].name, creatorHandle: creators[0].handle, avatar: creators[0].avatar, category: 'Nội thất', boardId: 'interiors' },
  { image: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=900&q=88', title: 'Sắc trắng của thành phố', description: 'Một góc nhìn khác về những khối bê tông.', creator: creators[3].name, creatorHandle: creators[3].handle, avatar: creators[3].avatar, category: 'Kiến trúc', boardId: 'visual-notes' },
  { image: 'https://images.unsplash.com/photo-1493548578639-b0c2416b9c29?auto=format&fit=crop&w=900&q=88', title: 'Chậm lại một chút', description: 'Coffee, flowers and an open window.', creator: creators[0].name, creatorHandle: creators[0].handle, avatar: creators[0].avatar, category: 'Lifestyle', boardId: 'slow-living' },
  { image: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=88', title: 'Nhà nhỏ, cảm giác lớn', description: 'Tối giản không có nghĩa là thiếu đi sự ấm áp.', creator: creators[2].name, creatorHandle: creators[2].handle, avatar: creators[2].avatar, category: 'Nội thất', boardId: 'interiors' },
  { image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=88', title: 'Nơi cuối tuần bắt đầu', description: 'Một chuyến đi ngắn để hít thở không khí trong lành.', creator: creators[1].name, creatorHandle: creators[1].handle, avatar: creators[1].avatar, category: 'Du lịch', boardId: 'slow-living' },
  { image: 'https://images.unsplash.com/photo-1501472312651-726afe119ff1?auto=format&fit=crop&w=900&q=88', title: 'Màu sắc của mùa hè', description: 'Một bảng màu dịu nhưng không nhạt.', creator: creators[3].name, creatorHandle: creators[3].handle, avatar: creators[3].avatar, category: 'Thiết kế', boardId: 'visual-notes' },
]

export const defaultPins: Pin[] = seed.map((pin, index) => ({
  ...pin,
  id: `pin-${index + 1}`,
  likes: 24 + index * 17,
  isLiked: false,
  isSaved: index === 0 || index === 4,
  comments: index === 0 ? [{ id: 'comment-1', author: 'An Nhiên', text: 'Ánh sáng đẹp quá, lưu lại nhé!', createdAt: '2 giờ trước' }] : [],
  createdAt: index < 3 ? 'Hôm nay' : 'Hôm qua',
}))
