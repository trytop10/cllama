// Help copy — Vietnamese (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>Thông tin chi tiết giao trang đang mở cho một «công thức» xử lý và lưu kết quả thành thẻ. Công thức chỉ là một prompt đã viết sẵn: «tóm tắt chỗ này», «tác giả thực sự muốn gì», «liệt kê mọi con số trong bài».</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Phía trên là các nút công thức, phía dưới là kết quả cũ. Cửa sổ hẹp thì thanh điều hướng xuống dưới.')}

      <h3>Cách chạy thông tin chi tiết</h3>
      <ol>
        <li>Mở trang muốn xem trong trình duyệt — cllama đọc <strong>tab đang hoạt động</strong>.</li>
        <li>Bấm biểu tượng ngôi sao trên thanh điều hướng để mở «Thông tin chi tiết».</li>
        <li>Bấm một nút công thức ở trên và chờ kết quả hiện ra bên dưới.</li>
      </ol>
      <p>Các nút đó đến từ «Công thức thông tin chi tiết». Bấm ba gạch ở góc trên trái: menu có «Công thức thông tin chi tiết» và «Neo nội dung», vào đó để thêm công thức và sửa prompt. Lưu lại, quay về màn hình thông tin chi tiết là các nút đã đổi. Nếu chỉ muốn xử lý một đoạn, hãy bôi đen đoạn đó rồi bấm chuột phải → <strong>Deep Insight</strong> → chọn công thức; thứ được gửi đi là phần bạn chọn.</p>

      <h3>Công thức thông tin chi tiết</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'Mỗi công thức là một nút. Bên phải thẻ là sửa, chia sẻ, xóa.')}
      <ul>
        <li>«Thêm» nhận tên và prompt. «Nhập» nhận một liên kết từ trang chia sẻ trên website.</li>
        <li>Công thức có sẵn sửa được nhưng không chia sẻ được. Tên có giới hạn độ dài, khoảng 50 ký tự.</li>
        <li>Prompt có thể dùng <code>\${doc.title}</code>, <code>\${doc.url}</code> và <code>\${doc.content}</code>. Không viết biến thì tiêu đề và nội dung trang được nối vào phía sau.</li>
        <li>Nếu công thức gắn với mô hình ảnh thì prompt là lệnh vẽ và kết quả là một thẻ hình.</li>
      </ul>

      <h3>Khi trang quá lộn xộn</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'Một quy tắc nghĩa là «với địa chỉ này, chỉ lấy phần này».')}
      <p>Có trang tính cả menu, quảng cáo, gợi ý và bình luận là nội dung bài, nên mô hình đọc luôn tất cả. Hãy đặt cho địa chỉ đó một selector CSS trong «Neo nội dung», từ đó chỉ phần mà selector chạm tới được gửi đi. Selector lấy trong công cụ dành cho nhà phát triển của trình duyệt: bấm chuột phải vào phần tử → Sao chép → Sao chép selector.</p>


      <h3>Tham số thông tin chi tiết</h3>
      ${figure('settings-params', 'Insight parameters page', 'Chỉ ảnh hưởng thông tin chi tiết; mô hình chọn trong cuộc trò chuyện không tới đây.')}
      <p>Chọn nguồn dữ liệu ở «AI thông tin chi tiết», chỉnh nhiệt độ, top_p và việc cho suy nghĩ, rồi lưu. Để trống nghĩa là dùng nhà cung cấp mặc định.</p>

      <h3>Kết quả giữ được bao lâu</h3>
      <p>Tối đa 1000 thẻ; quá mức đó thì thẻ cũ nhất tự động bị bỏ.</p>
      <p>Ở cửa sổ rộng, ba trang này (Công thức phân tích, Neo nội dung và Tham số phân tích) nằm trên thanh điều hướng ngay dưới biểu tượng Cài đặt: thanh này chỉ liệt kê các trang của chế độ đang xem, mỗi mục mở bằng một lần nhấn. Ở cửa sổ hẹp, chúng vẫn nằm sau nút ☰.</p>
    `
  },

  chat: {
    html: `
      <p>Cuộc trò chuyện của cllama không chỉ có một ô nhập. Bạn tự tạo kịch bản: một kịch bản gói lại nhân vật, prompt và ràng buộc mô hình. Thêm nhân vật vào kịch bản thì có thể trò chuyện kiểu «đối chiếu (Compare)» hoặc «bàn tròn (Roundtable)». Kịch bản còn tự đúc kết «ghi chú đã học» từ chính cuộc trò chuyện của mình, và bạn có thể gắn Skill cùng công cụ MCP để mô hình đọc trang và gọi dịch vụ ngoài.</p>

      <h3>Kịch bản</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'Mỗi thẻ là một kịch bản. Góc trên phải là chia sẻ, sửa, xóa.')}
      <ul>
        <li><strong>Đổi ở đâu</strong>: tiêu đề trên thanh trên của cuộc trò chuyện chính là menu kịch bản; mở ra và chọn cái khác. Mục cuối «Quản lý kịch bản» mở trang này ngay trong chế độ trò chuyện.</li>
        <li><strong>Quản lý ở đâu</strong>: trang «Kịch bản» trong chế độ trò chuyện — lối tắt trên thanh điều hướng dưới biểu tượng Cài đặt, hoặc «Quản lý kịch bản» trong menu tiêu đề.</li>
        <li><strong>Định nghĩa thế nào</strong>: «Thêm» tạo một cái. Bút chì trên thẻ sửa tên, prompt, nhân vật, chế độ thảo luận, mô hình gắn kèm và gợi ý mẫu. «Tạo bản sao» thêm một bản sao cùng nội dung với chế độ khác.</li>
        <li><strong>Ba chế độ</strong>: một nhân vật; đối chiếu (mỗi nhân vật trả lời cùng một câu, không thấy nhau); bàn tròn (mô hình trọng tài chọn từng người nói một). Bàn tròn cần «Mô hình trọng tài mặc định» trong Cài đặt → Nhà cung cấp API, và phải là mô hình loại quyết định.</li>
        <li><strong>Nhân vật</strong>: tên và prompt, mỗi cái có thể gắn mô hình riêng. Trong trò chuyện gọi bằng <kbd>@</kbd>: nhân vật được gọi chỉ trả lời những tin nhắn hướng tới mình.</li>
        <li><strong>Gợi ý mẫu</strong>: dòng hiện ra khi cuộc trò chuyện còn trống. Sửa ở đây.</li>
      </ul>

      <h3>Cuộc trò chuyện</h3>
      <ul>
        <li>Bấm ba gạch ở góc trên trái để mở danh sách: nhóm theo kịch bản, bấm một dòng để chuyển, bút chì đổi tên, thùng rác xóa một dòng. Thùng rác sau tên nhóm xóa toàn bộ cuộc trò chuyện của kịch bản đó.</li>
        <li>«Cuộc trò chuyện mới» trên thanh công cụ mở cuộc mới, cuộc cũ vẫn nằm trong danh sách. «Xóa cuộc trò chuyện này» xóa cuộc hiện tại, không phải chỉ làm trống tin nhắn.</li>
        <li>Cuộc trò chuyện mặc định lấy tên theo thời điểm tạo.</li>
      </ul>

      <h3>Ký hiệu có thể gõ</h3>
      <table class="help-table">
        <thead><tr><th>Gõ</th><th>Tác dụng</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>Ở đầu ô sẽ mở danh sách Skill: trên cùng là «Tự động chọn Skill» và «Không có Skill». Phím mũi tên để chọn, <kbd>Enter</kbd> hoặc <kbd>Tab</kbd> để xác nhận, <kbd>Esc</kbd> để đóng.</td></tr>
          <tr><td><kbd>/tên nội dung</kbd></td><td>Gửi một tin nhắn với Skill đó được ghim. Chỉ gõ <kbd>/tên</kbd> thì chỉ chọn nó (nếu Skill có câu mở đầu, câu đó được điền vào ô).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>Để AI nhìn lại cuộc trò chuyện này và rút ra quy tắc đáng nhớ. Cần chọn một kịch bản và có ít nhất một cặp hỏi đáp.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Gọi nhân vật trong kịch bản nhiều nhân vật: gõ @ ở đầu ô rồi chọn.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Gửi. <kbd>Shift</kbd>+<kbd>Enter</kbd> hoặc <kbd>Ctrl</kbd>+<kbd>Enter</kbd> xuống dòng.</td></tr>
        </tbody>
      </table>

      <h3>Biểu tượng trên thanh công cụ</h3>
      <table class="help-table">
        <thead><tr><th>Biểu tượng</th><th>Khi bấm</th></tr></thead>
        <tbody>
          <tr><td>Cuộc trò chuyện mới</td><td>Mở cuộc mới; cuộc cũ ở lại trong danh sách.</td></tr>
          <tr><td>Thùng rác (trong nhóm kịch bản)</td><td>Xóa <strong>cuộc trò chuyện này</strong> rồi chuyển sang cuộc còn lại.</td></tr>
          <tr><td>Kính lúp</td><td>Tìm kiếm, còn có <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. Phạm vi có thể là cuộc này, kịch bản này hoặc tất cả.</td></tr>
          <tr><td>Ngôi sao</td><td>Đã đánh dấu. Thứ được lưu là ảnh chụp câu trả lời, nên xóa cuộc trò chuyện cũng không mất.</td></tr>
          <tr><td>Tải xuống</td><td>Xuất toàn bộ cuộc trò chuyện ra HTML hoặc PDF (PDF đi qua hộp thoại in của trình duyệt).</td></tr>
          <tr><td>Kẹp giấy</td><td>Đính kèm tệp. Mô hình phải bật «đa phương thức»; mô hình ảnh chỉ nhận ảnh.</td></tr>
          <tr><td>Cá</td><td>Chế độ không ghi nhớ: tin nhắn này không mang lịch sử. Ghi nhớ theo từng kịch bản.</td></tr>
          <tr><td>Thanh trượt</td><td>Đổi nhanh mô hình, nhiệt độ và việc mô hình có được suy nghĩ hay không.</td></tr>
          <tr><td>Mũi tên lên/xuống</td><td>Thu gọn hoặc mở rộng mọi câu trả lời dài.</td></tr>
          <tr><td>Chữ i trong vòng tròn</td><td>Trang chủ và mã nguồn của tiện ích.</td></tr>
        </tbody>
      </table>

      <h3>Các nút trên một câu trả lời</h3>
      <p>Rê chuột lên câu trả lời của trợ lý, bốn biểu tượng nhỏ hiện ra bên phải phần đầu: <strong>sao chép</strong>, <strong>đánh dấu</strong> (ngôi sao đặc nghĩa là đã lưu), <strong>tải xuống</strong> (chỉ câu trả lời này, không tiêu đề, không chân trang) và <strong>xóa</strong>. Dưới mỗi câu trả lời là lượng token đã dùng; giá trị kèm <code>≈</code> là ước tính trong lúc truyền.</p>

      <h3>Skill</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'Mỗi dòng một Skill: dưới tên là mô tả và các công cụ được phép dùng.')}
      <ul>
        <li>Skill là một prompt cố định cộng danh sách công cụ được phép. Gõ <kbd>/</kbd> ở đầu ô để chọn; lựa chọn hiện trong viên thuốc phía trên ô, và biểu tượng đũa phía trên cũng mở trang này.</li>
        <li>«Tự động chọn Skill» để mô hình tự quyết định, «Không có Skill» không chèn gì. Lựa chọn chỉ có hiệu lực với cuộc trò chuyện này; cuộc khác giữ lựa chọn riêng.</li>
        <li>Các nút trên trang: biểu tượng tải xuống nhập Skill từ website, ＋ tạo mới, bút chì sửa, thùng rác xóa (Skill có sẵn bị xóa sẽ không tự quay lại). «Số vòng gọi công cụ» ở dưới giới hạn số vòng một câu trả lời được dùng: mặc định 6, tối đa 20.</li>
      </ul>

      <h3>Máy chủ MCP</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'Công cụ được đăng ký thành mcp_*; mô hình chỉ gọi được khi có Skill cho phép.')}
      <ul>
        <li>«Thêm máy chủ» nhận tên và địa chỉ Streamable HTTP. Máy chủ chỉ nói stdio phải chuyển sang HTTP trước. «Import MCP from website» nhận cấu hình người khác chia sẻ.</li>
        <li>Biểu tượng phích cắm trên dòng là kiểm tra kết nối, liệt kê công cụ của máy chủ đó, tham số và chế độ xem tương tác. Bên cạnh là chia sẻ, bút chì, thùng rác — chia sẻ lên website, sửa, xóa.</li>
        <li>Công cụ MCP chỉ dùng được khi có Skill cho phép. Cách nhẹ nhất là tích «Cũng dùng làm Skill» ở máy chủ: cllama tạo một Skill chứa toàn bộ công cụ của nó, chọn bằng <kbd>/</kbd>.</li>
        <li>Công cụ ghi dữ liệu hoặc gọi dịch vụ ngoài sẽ hỏi trước: cho phép một lần, luôn cho phép trong cuộc này, hoặc từ chối. Không trả lời trong năm phút thì tính là từ chối.</li>
        <li>«Hiển thị chế độ xem tương tác khi mở lại cuộc trò chuyện» quyết định chế độ xem trong cuộc cũ có tự tải hay không. «Gỡ lỗi ứng dụng tương tác» gắn bảng điều khiển và nhật ký bắt tay của chế độ xem vào đáy thẻ; «Mở trình gỡ lỗi MCP App» là trang riêng, dán HTML của chế độ xem vào và chạy độc lập.</li>
      </ul>

      <h3>Lịch sử chạy</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Mỗi lần gọi công cụ để lại một bản ghi; cái lỗi hiện màu đỏ.')}
      <ul>
        <li>Ba menu lọc theo nguồn, trạng thái và Skill; ô tìm kiếm bên phải tìm tên công cụ, tham số và lỗi.</li>
        <li>«Copy all» sao chép những gì đang lọc theo thứ tự trên màn hình. «Clear history» xóa tất cả. «Copy» trên một dòng chỉ sao chép dòng đó.</li>
        <li>Chữ nhỏ dưới câu trả lời chỉ là thông báo của lượt đó; muốn đọc lại toàn bộ quá trình thì vào đây.</li>
      </ul>

      <h3>Tạo và sửa ảnh</h3>
      <ul>
        <li>Trước hết cấu hình mô hình ảnh: Cài đặt → Nhà cung cấp API → thêm nhà cung cấp, loại OpenRouter, loại mô hình «Tạo ảnh», dán API key rồi chọn một mô hình ảnh.</li>
        <li>Chọn nhà cung cấp đó trong cuộc trò chuyện và chỉ cần mô tả điều bạn muốn rồi gửi — không cần lệnh.</li>
        <li>Muốn sửa ảnh: mỗi ảnh tạo ra có <strong>ô tích ở góc trên trái</strong> nghĩa là «dùng ảnh này làm đầu vào cho lượt sau»; ảnh mới nhất đã được tích sẵn. Sau đó viết «đổi nền thành ban đêm» rồi gửi, ảnh sẽ đi kèm.</li>
        <li>Bạn cũng có thể tự đính kèm ảnh tham chiếu bằng kẹp giấy. Lượt thành công sẽ xóa các tích, lượt lỗi giữ lại để thử lại dễ hơn.</li>
        <li>Loại video chưa dùng được; khi gửi, cllama nói rõ điều đó chứ không lặng lẽ chuyển sang văn bản.</li>
      </ul>

      <h3>Ghi chú đã học</h3>
      <ol>
        <li>Bấm nút suy ngẫm trên thanh công cụ hoặc gõ <kbd>/evolve</kbd>.</li>
        <li>AI liệt kê vài quy tắc đáng nhớ — hoặc nói lần này chẳng có gì để giữ.</li>
        <li>Tích những cái cần rồi bấm «Nhập»; chỉ khi đó chúng mới được lưu.</li>
        <li>Chúng thuộc kịch bản hiện tại và được chèn như tài liệu tham khảo mỗi lượt, không bao giờ chạy như mệnh lệnh. Xem, xóa hoặc tắt việc chèn bất cứ lúc nào.</li>
      </ol>
      <p>Ở cửa sổ rộng, biểu tượng danh sách dưới biểu tượng Cài đặt mở thẳng danh sách phiên này; ở cửa sổ hẹp vẫn nằm sau nút ☰. Kịch bản, Skill, MCP và lịch sử chạy nằm trong cùng nhóm lối tắt.</p>
    `
  },

  settings: {
    html: `
      <h3>Nhà cung cấp API</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'Một loại nhà cung cấp có thể có nhiều mục; ngôi sao quyết định mục mặc định.')}
      <p>Bấm ＋ để thêm: chọn loại nhà cung cấp, điền địa chỉ và khóa, tích các khả năng, chọn loại mô hình. Hộp thoại còn lấy được danh sách mô hình; với mô hình ảnh thì đặt luôn kích thước mặc định ở đó.</p>
      <p>Ngôi sao trên thẻ đặt làm mặc định (khi đó có nhãn Default), bút chì sửa, thùng rác xóa. «Đa phương thức» quản việc đính kèm, «hỗ trợ gọi công cụ» quyết định có gửi danh sách công cụ trong yêu cầu hay không — Anthropic luôn dùng công cụ gốc nên không cần tích. «Mô hình trọng tài mặc định» ở cuối trang dùng cho kịch bản bàn tròn và phải là mô hình loại quyết định.</p>

      <h3>Tài khoản</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'Token chỉ được gửi tới website.')}
      <p>Dán token tạo trên trang tài khoản của website rồi lưu. «Kiểm tra» xem token còn dùng được không, «Xóa» gỡ nó đi. «Xem thông tin tài khoản» mở trang tài khoản của bạn trên website.</p>

      <h3>Sao lưu</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Tích các mục muốn đóng gói; bên phải là kích thước và số lượng ước chừng.')}
      <p>Tích mục rồi «Back up locally» tải xuống tệp JSON, hoặc «Back up now» tải lên đám mây (phải có token tài khoản trước). Cuối trang hiện dữ liệu cục bộ chiếm bao nhiêu.</p>

      <h3>Khôi phục</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'Nhập vào sẽ ghi đè dữ liệu của các mục tương ứng.')}
      <p>Chọn tệp để nhập, hoặc khôi phục từ đám mây. Nếu sau đó thấy tiếc, «Undo last restore» đưa về đúng trạng thái trước đó.</p>

      <h3>Khác</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'Cả hai chỉ ảnh hưởng thanh điều hướng của giao diện hợp nhất.')}
      <p>Thanh điều hướng mặc định ở bên phải và có thể chuyển sang bên trái. «Hiện tên dưới biểu tượng» giữ nhãn luôn hiện; mặc định thanh chỉ có biểu tượng và tên hiện khi rê chuột. Cửa sổ hẹp thì thanh ở dưới và cài đặt vị trí không có tác dụng.</p>

      <p class="doc-foot">Skill, MCP, kịch bản và lịch sử chạy được nói trong «Đối thoại»; công thức thông tin chi tiết và neo nội dung trong «Thông tin chi tiết».</p>
    `
  }
};
