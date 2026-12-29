import type { DayMarks, SlotMark } from "@/lib/trips/classify";

/**
 * Every user-facing string in the app. Code stays in English (CLAUDE.md §3.6);
 * only this file holds Vietnamese, so a second locale is a sibling file later.
 */
export const vi = {
  app: {
    name: "BeeRoute",
    tagline: "Tối ưu tuyến giao hàng",
  },

  theme: {
    switchToDark: "Chuyển sang chế độ tối",
    switchToLight: "Chuyển sang chế độ sáng",
  },

  nav: {
    label: "Điều hướng chính",
    route: "Tuyến đường",
    trips: "Lịch chuyến",
    companies: "Công ty",
  },

  login: {
    title: "Đăng nhập",
    subtitle: "Đăng nhập để lưu danh sách công ty và sắp xếp tuyến giao hàng.",
    google: "Đăng nhập bằng Google",
    signingIn: "Đang chuyển sang Google…",
    error: "Đăng nhập không thành công:",
    note: "Hiện chỉ hỗ trợ đăng nhập bằng Google.",
  },

  authError: {
    title: "Đăng nhập không thành công",
    body: "Không đổi được mã đăng nhập từ Google. Thử lại, nếu vẫn lỗi thì kiểm tra cấu hình Google OAuth trong Supabase.",
    retry: "Thử lại",
  },

  account: {
    title: "Tài khoản",
    open: "Mở menu tài khoản",
    settings: "Cài đặt",
    signOut: "Đăng xuất",
  },

  settings: {
    title: "Cài đặt",
    subtitle: "Những thứ đặt một lần rồi khỏi nhập lại mỗi sáng.",
    defaultStart: "Điểm bắt đầu mặc định",
    defaultStartHint:
      "Mỗi lần mở trang Tối ưu tuyến, điểm bắt đầu sẽ tự điền sẵn chỗ này. Thường là kho lấy hàng. Để trống thì app hỏi lại mỗi lần.",
    defaultStartEmpty: "Chưa đặt. Trang tối ưu sẽ hỏi điểm bắt đầu mỗi lần.",
    clear: "Xoá điểm mặc định",
    save: "Lưu cài đặt",
    saving: "Đang lưu…",
    saved: "Đã lưu.",
  },

  route: {
    title: "Tối ưu tuyến",
    start: "Điểm bắt đầu",
    useCurrentLocation: "Vị trí hiện tại",
    enterAddress: "Nhập địa chỉ",
    addressPlaceholder: "Dán link Google Maps của địa điểm",
    destinations: "Các điểm đến",
    addDestination: "Thêm điểm đến",
    noDestinations: "Chưa chọn điểm đến nào.",
    noDestinationsHint: 'Bấm "Thêm điểm đến" để chọn công ty cần giao.',
    removeDestination: "Xoá điểm này",
    optimize: "Tối ưu tuyến",
    locating: "Đang lấy vị trí…",
    currentLocationHint:
      "Trình duyệt sẽ hỏi quyền truy cập vị trí khi bấm Tối ưu tuyến.",
    errorNoDestinations: "Phải chọn ít nhất một điểm đến.",
    errorNoStart:
      "Chưa có toạ độ điểm bắt đầu. Chọn địa chỉ từ gợi ý hoặc dán toạ độ.",
    errorGeneric: "Không tính được tuyến. Thử lại.",
    splitNote: (n: number) =>
      `Tuyến dài quá giới hạn của một link Google Maps nên được chia thành ${n} chặng. Chạy xong chặng này thì mở chặng kế tiếp.`,
    useDefaultStart: "Dùng điểm mặc định",
    defaultStartApplied: (label: string) =>
      `Đang dùng điểm mặc định: ${label}. Đổi được ở ngay dưới.`,
    resultTitle: "Thứ tự đã tối ưu",
    startLabel: "Bắt đầu",
    /** Only old trips still carry an end point; new routes stop at the last drop. */
    endLabel: "Kết thúc",
    totalDistance: "Tổng quãng đường",
    roadDistanceNote:
      "Khoảng cách theo đường ô tô (OSRM). Thứ tự được chọn để tổng quãng đường ngắn nhất, có tính cả quãng quay về điểm xuất phát. Đường đi thật do Google Maps dẫn.",
    roadFallback:
      "Không lấy được khoảng cách đường thật nên đã xếp theo kiểu gần trước, xa sau.",
    fetchingRoad: "Đang lấy khoảng cách đường thật…",
    ordering: "Cách xếp thứ tự",
    orderingNearest: "Gần trước",
    orderingOptimal: "Tối ưu đường thật",
    orderingNearestHint:
      "Từ điểm xuất phát tới điểm gần nhất, rồi luôn tới điểm gần điểm vừa giao nhất. Xếp ngay trên máy, không cần mạng.",
    orderingOptimalHint:
      "Lấy khoảng cách theo đường thật (đường ô tô) và thử mọi thứ tự, có tính quãng quay về điểm xuất phát. Cần mạng; lỗi thì tự xếp theo gần trước.",
    straightLineNote:
      "Khoảng cách đường chim bay, chỉ dùng để sắp thứ tự. Đường đi thật do Google Maps tính.",
    openInMaps: "Mở cả tuyến trên Google Maps",
    openThisStop: "Dẫn tới điểm này",
    openLeg: (n: number) => `Mở chặng ${n}`,
    travelMode: "Phương tiện",
    motorbike: "Xe máy",
    car: "Ô tô",
    contacts: "Liên hệ",
    note: "Ghi chú",
  },

  address: {
    placeholder: "Dán link Google Maps của địa điểm",
    hint: "Tìm địa điểm trên Google Maps rồi dán link vào đây. Dán toạ độ dạng 10.749046, 106.635174 cũng được.",
    shortLink:
      "Link rút gọn chưa có toạ độ. Mở nó trên Google Maps rồi chép link đầy đủ trên thanh địa chỉ.",
  },

  geo: {
    unsupported:
      "Trình duyệt này không hỗ trợ lấy vị trí. Dán link Google Maps thay nhé.",
    denied:
      "Bạn đã từ chối quyền vị trí. Bật lại trong cài đặt trình duyệt, hoặc chuyển sang Nhập địa chỉ.",
    timeout: "Lấy vị trí quá lâu. Thử lại hoặc nhập địa chỉ tay.",
    failed: "Không lấy được vị trí. Thử lại hoặc nhập địa chỉ tay.",
  },

  picker: {
    title: "Chọn công ty",
    description: "Chọn các công ty cần giao trong chuyến này.",
    search: "Tìm theo tên, địa chỉ, người liên hệ, số",
    selectedCount: (n: number) => `Đã chọn ${n} công ty`,
    pickedInGroup: (n: number) => `${n} đã chọn`,
    done: "Xong",
    cancel: "Huỷ",
    empty: "Chưa có công ty nào.",
    notFound: "Không tìm thấy công ty phù hợp.",
    create: "Tạo công ty mới",
  },

  companies: {
    title: "Công ty",
    search: "Tìm công ty",
    create: "Tạo công ty",
    empty: "Chưa có công ty nào.",
    emptyHint: "Tạo công ty để dùng làm điểm giao hàng.",
    contactCount: (n: number) => `${n} số liên hệ`,
    publicBadge: "Công khai",
    noContact: "Chưa có số liên hệ",
    openMap: "Bản đồ",
    openMapFor: (name: string) => `Mở vị trí ${name} trên Google Maps`,
    searchPlaceholder: "Tìm theo tên, địa chỉ, người liên hệ, số",
    clearSearch: "Xoá ô tìm",
    notFound: "Không tìm thấy công ty phù hợp.",
    resultCount: (shown: number, total: number) =>
      `${shown} / ${total} công ty`,
  },

  groups: {
    far: "Nhóm tỉnh xa / đi xa",
    farHint:
      "Bật lên thì chuyến nào có ghé công ty trong nhóm này sẽ hiện là Tỉnh xa trên lịch (vạch đỏ, nhãn Tỉnh xa).",
    farBadge: "Tỉnh xa",
    create: "Tạo nhóm",
    createTitle: "Tạo nhóm mới",
    edit: "Sửa nhóm",
    editTitle: "Sửa nhóm",
    editHint:
      "Tick để thêm công ty vào nhóm, bỏ tick để đưa ra ngoài. Chỉ hiện công ty chưa có nhóm; công ty đã ở nhóm khác không hiện ở đây.",
    noCandidates:
      "Nhóm chưa có công ty nào và cũng không còn công ty lẻ nào để thêm.",
    saveMembers: (n: number) => `Lưu (${n} công ty)`,
    delete: "Xoá nhóm",
    name: "Tên nhóm",
    namePlaceholder: "Ví dụ: Bình Dương",
    save: "Lưu",
    cancel: "Huỷ",
    actions: (name: string) => `Thao tác với nhóm ${name}`,
    count: (n: number) => `${n} công ty`,
    empty: "Chưa có công ty nào trong nhóm này.",
    deleteConfirmTitle: "Xoá nhóm này?",
    deleteConfirmBody: (name: string, n: number) =>
      n === 0
        ? `Xoá nhóm "${name}".`
        : `Xoá nhóm "${name}". ${n} công ty trong nhóm sẽ ra ngoài thành công ty lẻ, không bị xoá.`,
    duplicate: (name: string) => `Đã có nhóm tên "${name}".`,
    gone: "Nhóm này không còn nữa. Tải lại trang rồi chọn lại.",
    ungrouped: "Chưa có nhóm",
    field: "Nhóm",
    none: "Không có nhóm",
    fieldHint: "Gom các công ty cùng khu vực hoặc cùng tuyến để dễ tìm.",
  },
  scan: {
    open: "Chụp ảnh để lấy thông tin",
    title: "Lấy thông tin từ ảnh",
    hint: "Chụp phiếu giao hàng, danh thiếp hoặc biển hiệu. App đọc chữ trong ảnh thành từng dòng để mày chép hoặc gán vào tên công ty, địa chỉ, số điện thoại…",
    privacy:
      "Đọc chữ ngay trên điện thoại, không gửi ảnh đi đâu và không lưu ảnh. Lần đầu cần tải bộ đọc chữ khoảng 10MB.",
    photoAlt: "Ảnh vừa chụp",
    opening: "Đang mở ảnh…",
    cropHint:
      "Kéo khung ôm sát phần có tên, địa chỉ, số điện thoại — bỏ nền và phần không cần. Chữ phải nằm ngang: ảnh bị dọc thì bấm Xoay.",
    frameLabel: "Khung chọn vùng đọc chữ",
    rotate: "Xoay",
    wholePhoto: "Cả ảnh",
    read: "Đọc chữ",
    recrop: "Cắt lại khung",
    preparing: "Đang làm rõ ảnh…",
    loadingEngine: "Đang tải bộ đọc chữ… (chỉ lâu ở lần đầu)",
    reading: (percent: number) => `Đang đọc chữ… ${percent}%`,
    nothingFound:
      "Không đọc được chữ nào. Kéo khung sát phần chữ hơn, xoay cho chữ nằm ngang, hoặc chụp lại gần hơn và đủ sáng.",
    viewLabel: "Cách xem các dòng đọc được",
    viewList: "Danh sách",
    viewPhoto: "Trên ảnh",
    photoHint:
      "Chạm vào khung để chép dòng đó, rồi sửa hoặc gán trường ở dưới.",
    drawRegion: "Khoanh vùng",
    stopDrawing: "Thôi khoanh",
    drawHint:
      "Kéo một khung ôm sát chữ cần lấy (một dòng hoặc vài dòng). App đọc riêng vùng đó và thay các dòng cũ trong vùng.",
    regionReading: "Đang đọc vùng đã khoanh…",
    regionNothing:
      "Không đọc được chữ trong vùng này. Bấm Khoanh vùng, kéo khung sát chữ hơn (phóng to cho dễ) rồi thử lại.",
    zoomIn: "Phóng to",
    zoomOut: "Thu nhỏ",
    copiedFromPhoto: "Đã chép dòng này",
    snippetAlt: "Chỗ trên ảnh mà dòng này được đọc ra",
    unclearLines: (n: number) => `Dòng đọc không rõ (${n}) — bấm để xem`,
    failed: "Không đọc được ảnh. Thử lại.",
    tryAgain: "Chụp lại",
    retake: "Chụp ảnh khác",
    reviewHint:
      "Mỗi dòng đã được đoán sẵn một trường; đổi lại nếu sai. Sửa chữ ngay trong ô nếu đọc nhầm. Tick nhiều dòng để gán cùng lúc.",
    assignSelected: (n: number) => `Gán ${n} dòng:`,
    chooseField: "Chọn trường…",
    selectLine: "Chọn dòng này",
    lineText: "Nội dung dòng",
    fieldFor: "Gán dòng này vào",
    copyLine: "Chép dòng này",
    fields: {
      ignore: "Bỏ qua",
      company: "Tên công ty",
      address: "Địa chỉ",
      phone: "Số điện thoại",
      contactName: "Người liên hệ",
      note: "Ghi chú",
    },
    nothingAssigned: "Chưa gán dòng nào vào trường nào.",
    summary: (r: {
      displayName: string | null;
      address: string | null;
      note: string | null;
      contacts: unknown[];
    }) =>
      [
        r.displayName && "tên công ty",
        r.address && "địa chỉ",
        r.contacts.length > 0 && `${r.contacts.length} liên hệ`,
        r.note && "ghi chú",
      ]
        .filter(Boolean)
        .join(", ")
        .replace(/^/, "Sẽ điền: ") + ".",
    apply: "Điền vào form",
    findAddress: "Tìm địa chỉ này trên Google Maps",
    findAddressHint:
      "Địa chỉ lấy từ ảnh chưa có toạ độ. Mở Google Maps, chọn đúng chỗ, chép link rồi dán lại vào ô địa chỉ.",
  },
  merge: {
    start: "Gộp công ty trùng",
    selectHint:
      "Chọn từ 2 công ty trở lên cần gộp làm một, rồi bấm Tiếp tục để chọn công ty giữ lại.",
    cancel: "Huỷ",
    next: (n: number) => (n < 2 ? "Chọn ít nhất 2" : `Tiếp tục (${n})`),
    pickTitle: "Giữ lại công ty nào?",
    pickBody:
      "Các công ty còn lại sẽ bị xoá. Số liên hệ, ghi chú, ảnh mã vào cổng và các chuyến cũ của chúng được chuyển sang công ty giữ lại; chuyến cũ sẽ hiện tên và địa chỉ của công ty này.",
    keeps: "Giữ lại",
    goes: "Gộp vào rồi xoá",
    confirm: (n: number, name: string) => `Gộp ${n} công ty vào "${name}"`,
    back: "Quay lại",
  },
  companyForm: {
    createTitle: "Tạo công ty",
    editTitle: "Sửa công ty",
    displayName: "Tên hiển thị",
    displayNamePlaceholder: "Ví dụ: Kho Tân Bình",
    address: "Địa chỉ",
    addressPlaceholder: "Dán link Google Maps của địa điểm",
    addressHint: "Phải có toạ độ thì mới lưu được.",
    coordinates: "Toạ độ",
    contacts: "Liên hệ",
    contactsHint:
      "Thêm được nhiều dòng. Dòng để trống hoàn toàn sẽ không được lưu.",
    isPublic: "Cho người khác tìm thấy công ty này",
    isPublicHint:
      "Bật lên thì mọi người dùng BeeRoute khác đều xem được công ty này, kể cả số liên hệ và ghi chú. Tắt thì chỉ mình bạn thấy.",
    deleteConfirmTitle: "Xoá công ty này?",
    deleteConfirmBody: (name: string) =>
      `Xoá "${name}", toàn bộ số liên hệ và ảnh mã vào cổng của nó. Không khôi phục được.`,
    contactName: "Người liên hệ / phòng ban",
    contactNamePlaceholder: "Ví dụ: Anh Hùng - kho",
    phone: "Số điện thoại",
    phonePlaceholder: "0901234567",
    addContact: "Thêm liên hệ",
    removeContact: "Xoá liên hệ này",
    contactsEmpty: "Chưa có liên hệ nào.",
    contactNoName: "Chưa có tên",
    contactNoPhone: "Chưa có số",
    addContactTitle: "Thêm liên hệ",
    editContactTitle: "Sửa liên hệ",
    editContact: "Sửa",
    saveContact: "Lưu liên hệ",
    openZalo: "Mở Zalo",
    openZaloFor: (phone: string) => `Mở Zalo với số ${phone}`,
    copyPhone: "Chép số",
    copyPhoneFor: (phone: string) => `Chép số ${phone}`,
    copied: "Đã chép",
    contactEmptyError: "Nhập tên hoặc số điện thoại.",
    note: "Ghi chú",
    notePlaceholder:
      "Việc cần làm khi tới nơi: gọi ai, thủ tục vào cổng, có lấy mẫu không…",
    save: "Lưu",
    cancel: "Huỷ",
    delete: "Xoá công ty",
    gatePhoto: "Mã vào cổng",
    gatePhotoHint:
      "Chụp mã QR, thẻ hoặc bảng hướng dẫn để vào cổng. Mỗi công ty một ảnh.",
    gatePhotoEmpty: "Chưa có ảnh mã vào cổng.",
    gatePhotoRetake: "Chụp lại",
    gatePhotoRemove: "Xoá ảnh mã vào cổng",
    gatePhotoPending: "Ảnh mới sẽ được lưu khi bấm Lưu.",
    gatePhotoWillRemove: "Ảnh sẽ bị xoá khi bấm Lưu.",
    gatePhotoUndo: "Hoàn tác",
    gatePhotoUploading: "Đang tải ảnh lên…",
    sessionExpired: "Phiên đăng nhập đã hết hạn. Đăng nhập lại rồi thử lại.",
    savedButExtraFailed: (detail: string) =>
      `Đã lưu công ty nhưng chưa lưu được nhóm hoặc ảnh mã vào cổng: ${detail}`,
    duplicateName: (name: string) =>
      `Đã có công ty tên "${name}". Đặt tên khác để phân biệt.`,
    openDuplicate: "Mở công ty trùng tên",
  },

  calendar: {
    weekdays: ["T2", "T3", "T4", "T5", "T6", "T7", "CN"],
    months: [
      "Tháng 1",
      "Tháng 2",
      "Tháng 3",
      "Tháng 4",
      "Tháng 5",
      "Tháng 6",
      "Tháng 7",
      "Tháng 8",
      "Tháng 9",
      "Tháng 10",
      "Tháng 11",
      "Tháng 12",
    ],
    monthYear: (month: string, year: number) => `${month} ${year}`,
    prevMonth: "Tháng trước",
    nextMonth: "Tháng sau",
    today: "Hôm nay",
    swipeHint: "Vuốt ngang để đổi tháng",
    weekdayNames: [
      "Thứ hai",
      "Thứ ba",
      "Thứ tư",
      "Thứ năm",
      "Thứ sáu",
      "Thứ bảy",
      "Chủ nhật",
    ],
    summaryLabel: (month: number, year: number) => `Tháng ${month}/${year}`,
    summaryTrips: "chuyến",
    summaryStops: "điểm giao",
    summaryFar: "tỉnh xa",
    summarySamples: "lần lấy mẫu",
    legendTrip: "Có chuyến",
    legendFar: "Đi tỉnh xa",
    legendSample: "Có lấy mẫu",
    /** Read by screen readers instead of the bare date and coloured marks. */
    dayLabel: (day: number, marks: DayMarks) => {
      const slot = (name: string, m: SlotMark) =>
        m === "none"
          ? null
          : m === "far"
            ? `${name} đi tỉnh xa`
            : `${name} có chuyến`;
      const parts = [
        slot("sáng", marks.morning),
        slot("chiều", marks.afternoon),
        marks.sample ? "có lấy mẫu" : null,
      ].filter(Boolean);
      return parts.length ? `Ngày ${day}: ${parts.join(", ")}` : `Ngày ${day}`;
    },
  },

  trips: {
    title: "Lịch chuyến",
    morning: "Sáng",
    afternoon: "Chiều",
    mainTrip: "Chuyến chính",
    extraTrips: "Chuyến phụ",
    noTripThisSlot: "Chưa có chuyến",
    createHere: "Tạo chuyến",
    createShort: "Tạo",
    betweenStops: (n: number) => `(+${n} điểm giữa)`,
    allDone: "Xong",
    stopCount: (n: number) => `${n} điểm`,
    straightKm: (km: string) => `${km} km chim bay`,
    far: "Tỉnh xa",
    sampleBadge: (samples: number, stops: number) =>
      stops === 1 ? "Có mẫu" : `Có mẫu · ${samples} điểm`,
    deliveredCount: (done: number, total: number) =>
      done === total ? "Đã giao hết" : `Đã giao ${done}/${total}`,
    openTrip: "Xem chuyến",
    pickADay: "Chọn một ngày để xem chuyến.",
    delete: "Xoá chuyến",
    deleteConfirmTitle: "Xoá chuyến này?",
    deleteConfirmBody:
      "Xoá cả thứ tự điểm và toàn bộ ảnh chứng từ đã chụp. Không khôi phục được.",
  },

  tripMap: {
    title: "Bản đồ chuyến",
    open: "Bản đồ",
    pending: "Chưa giao",
    delivered: "Đã giao",
    note: "Chỉ hiện vị trí các điểm, không phải đường đi.",
    empty: "Chuyến này không có điểm nào để hiện trên bản đồ.",
    navigate: "Dẫn đường",
    contacts: (n: number) => `Liên hệ (${n})`,
    contactsHint: "Bấm số để gọi, hoặc mở Zalo, chép số.",
    markDelivered: "Giao xong",
    markPending: "Bỏ giao xong",
    saving: "Đang lưu…",
  },
  tripDetail: {
    contacts: (n: number) => `Liên hệ (${n})`,
    more: "Thêm",
    progress: (done: number, total: number) => `Đã giao ${done}/${total}`,
    nextIs: (n: number) => `Kế tiếp: điểm ${n}`,
    nextLabel: "Kế tiếp:",
    nextChip: "Kế tiếp",
    allDelivered: "Đã giao hết",
    allDeliveredCount: (n: number) => `Đã giao hết ${n} điểm`,
    openAllInMaps: "Mở Google Maps",
    endsAtLastStop: "Kết thúc ở điểm giao cuối",
    deliveredShort: (time: string) => `Đã giao ${time}`,
    sampleTaken: "có mẫu",
    photoCount: (n: number) => `${n} ảnh`,
    noteChip: "Ghi chú",
    noteChipFilled: "Có ghi chú",
    noteDone: "Xong",
    sampleOn: "Có mẫu",
    sampleOff: "Mẫu",
    companyInfo: "Thông tin công ty, ảnh mã vào cổng",
    edit: "Sửa tuyến",
    editCompany: "Sửa thông tin công ty",
    gatePhotoOpen: "Chạm vào ảnh để mở to.",
    delivered: "Đã giao",
    markDelivered: "Đánh dấu đã giao",
    deliveredAt: (time: string) => `Đã giao lúc ${time}`,
    sample: "Lấy mẫu",
    sampleHint: "Bật khi điểm này có lấy mẫu mang về.",
    stopNote: "Ghi chú giao hàng",
    stopNotePlaceholder: "Ghi lại việc đã làm ở điểm này…",
    companyGone:
      "Công ty này đã bị xoá. Thông tin bên dưới là bản lưu lúc chạy chuyến.",
  },

  photos: {
    title: "Ảnh chứng từ",
    take: "Chụp ảnh",
    pick: "Chọn từ thư viện",
    kinds: {
      order: "Đơn hàng",
      receipt: "Phiếu biên nhận",
      warehouse: "Phiếu xuất kho",
      sample: "Mẫu",
    },
    kindLabel: "Loại ảnh",
    empty: "Chưa có ảnh nào.",
    uploading: "Đang tải lên…",
    compressing: "Đang nén ảnh…",
    compressed: (from: string, to: string) => `Đã nén ${from} → ${to}`,
    failed: "Tải ảnh lên không thành công.",
    retry: "Thử lại",
    delete: "Xoá ảnh",
    expired: "Tải lại trang để xem ảnh.",
    limit: (n: number) => `Mỗi điểm tối đa ${n} ảnh.`,
    takenAt: (time: string) => `Chụp lúc ${time}`,
  },

  saveTrip: {
    finish: "Hoàn tất",
    title: "Lưu thành chuyến",
    description: "Chọn ngày và buổi cho chuyến này.",
    date: "Ngày",
    slot: "Buổi",
    save: "Lưu chuyến",
    saving: "Đang lưu…",
    savedMain: (slot: string) => `Đã lưu vào chuyến chính buổi ${slot}`,
    savedExtra: (slot: string) => `Đã lưu vào chuyến phụ buổi ${slot}`,
    update: "Lưu thay đổi",
    reoptimiseFirst: "Bấm Tối ưu tuyến trước khi lưu.",
    dropWarning: (names: string, photos: number) =>
      `Bỏ ${names} khỏi chuyến sẽ xoá ${photos} ảnh đã chụp.`,
  },

  common: {
    required: "Bắt buộc",
    optional: "Không bắt buộc",
    back: "Quay lại",
    close: "Đóng",
    loading: "Đang tải…",
    km: "km",
  },
} as const;
