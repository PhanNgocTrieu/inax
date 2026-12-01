import { Crumbs } from '@/components/ui/Crumbs'
import { Favorites } from '@/features/catalog/Favorites'

export const metadata = { title: 'Sản phẩm yêu thích', robots: { index: false } }

export default function FavoritesPage() {
    return (
        <>
            <div className="container page-head">
                <Crumbs items={[['Yêu thích']]} />
                <h1 className="display h1">Sản phẩm yêu thích</h1>
                <p className="lead">
                    Lưu lại các mẫu bạn thích để so sánh, đặt mẫu thật hoặc gửi cho chúng tôi báo
                    giá cả danh sách.
                </p>
            </div>
            <div className="container" style={{ paddingBottom: 96 }}>
                <Favorites />
            </div>
        </>
    )
}
