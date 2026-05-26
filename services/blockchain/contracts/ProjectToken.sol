// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

/**
 * @title ProjectToken
 * @notice Token ERC20 yang merepresentasikan kepemilikan pendanaan
 *         pada satu proyek koperasi. Satu contract = satu proyek.
 *
 * PERUBAHAN DARI VERSI LAMA:
 *  - Tambah Ownable: hanya owner (backend wallet) yang bisa mint/burn
 *  - Tambah Pausable: emergency stop jika ada bug
 *  - Semua int256 -> uint256 (nilai finansial tidak boleh negatif)
 *  - Hapus Counters.sol (deprecated), ganti counter biasa
 *  - Hapus getter loop O(n): getAllTokens, getTokenByProjectId, dll
 *    -> Semua query data dilakukan via event logs di backend (ethers queryFilter)
 *  - TokenDetail disimpan di mapping, query by tokenId langsung O(1)
 */
contract ProjectToken is ERC20, Ownable, Pausable {

    // ─────────────────────────────────────────────
    // STRUCTS
    // ─────────────────────────────────────────────

    struct TokenDetail {
        string  tokenId;
        string  idProjek;
        string  idUser;
        uint256 nilai;        // rupiah, bukan ether — owner yang mint
    }

    struct ChartToken {
        string  chartTokenId;
        string  idUser;
        string  idProjek;
        uint256 nominal;
        uint256 createdAt;
    }

    struct HistoryToken {
        string  historyTokenId;
        string  chartTokenId;
        uint256 totalNilai;
        uint256 createdAt;
    }

    // ─────────────────────────────────────────────
    // STATE
    // ─────────────────────────────────────────────

    uint256 private _tokenCounter;
    uint256 private _chartCounter;
    uint256 private _historyCounter;

    mapping(string => TokenDetail)  public tokenDetails;
    mapping(string => ChartToken)   public chartTokens;
    mapping(string => HistoryToken) public historyTokens;

    // ─────────────────────────────────────────────
    // EVENTS — sumber data utama untuk backend query
    // ─────────────────────────────────────────────

    event TokenCreated(
        string indexed tokenId,
        string indexed idProjek,
        string          idUser,
        uint256         nilai,
        uint256         timestamp
    );

    event TokenNominalReset(
        string indexed tokenId,
        uint256         nilaiSebelum,
        uint256         timestamp
    );

    event TokenUserUpdated(
        string indexed tokenId,
        string          newIdUser,
        uint256         timestamp
    );

    event ChartTokenCreated(
        string indexed chartTokenId,
        string indexed idUser,
        string indexed idProjek,
        uint256        nominal,
        uint256        createdAt
    );

    event HistoryTokenCreated(
        string indexed historyTokenId,
        string indexed chartTokenId,
        uint256        totalNilai,
        uint256        createdAt
    );

    // ─────────────────────────────────────────────
    // CONSTRUCTOR
    // ─────────────────────────────────────────────

    /**
     * @param idProjek  ID proyek dari database backend (untuk logging)
     * @param initialOwner  Alamat wallet backend/admin koperasi
     */
    constructor(
        string memory idProjek,
        address initialOwner
    )
        ERC20(
            string(abi.encodePacked("ProjectToken-", idProjek)),
            string(abi.encodePacked("PTKN-", idProjek))
        )
    {
        // OZ v4: Ownable() tidak terima argument, transfer manual ke initialOwner
        _transferOwnership(initialOwner);
    }

    // ─────────────────────────────────────────────
    // MODIFIERS
    // ─────────────────────────────────────────────

    modifier validId(string memory id) {
        require(bytes(id).length > 0, "ProjectToken: ID tidak boleh kosong");
        _;
    }

    // ─────────────────────────────────────────────
    // TOKEN FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Buat token baru untuk seorang pendana pada proyek ini.
     *         Hanya owner (backend wallet) yang boleh memanggil.
     * @param idProjek  ID proyek dari database
     * @param idUser    ID user pendana dari database
     * @param nilai     Nominal investasi dalam satuan terkecil (IDR)
     */
    function createToken(
        string memory idProjek,
        string memory idUser,
        uint256 nilai
    )
        external
        onlyOwner
        whenNotPaused
        validId(idProjek)
        validId(idUser)
    {
        require(nilai > 0, "ProjectToken: nilai harus lebih dari 0");

        _tokenCounter++;
        string memory tokenId = string(
            abi.encodePacked("TKN-", _toString(block.timestamp), "-", _toString(_tokenCounter))
        );

        _mint(owner(), nilai);

        tokenDetails[tokenId] = TokenDetail({
            tokenId:  tokenId,
            idProjek: idProjek,
            idUser:   idUser,
            nilai:    nilai
        });

        emit TokenCreated(tokenId, idProjek, idUser, nilai, block.timestamp);
    }

    /**
     * @notice Update kepemilikan token (misal: transfer antar anggota).
     */
    function updateTokenUser(
        string memory tokenId,
        string memory newIdUser
    )
        external
        onlyOwner
        whenNotPaused
        validId(newIdUser)
    {
        require(
            bytes(tokenDetails[tokenId].tokenId).length > 0,
            "ProjectToken: token tidak ditemukan"
        );
        tokenDetails[tokenId].idUser = newIdUser;

        emit TokenUserUpdated(tokenId, newIdUser, block.timestamp);
    }

    /**
     * @notice Reset nominal token ke 0 dan burn supply-nya.
     *         Digunakan saat proyek selesai / token dicairkan.
     */
    function resetTokenNominal(string memory tokenId)
        external
        onlyOwner
        whenNotPaused
    {
        require(
            bytes(tokenDetails[tokenId].tokenId).length > 0,
            "ProjectToken: token tidak ditemukan"
        );

        uint256 nilai = tokenDetails[tokenId].nilai;
        require(nilai > 0, "ProjectToken: nilai sudah 0");

        tokenDetails[tokenId].nilai = 0;
        _burn(owner(), nilai);

        emit TokenNominalReset(tokenId, nilai, block.timestamp);
    }

    /**
     * @notice Query token by ID — O(1), aman.
     */
    function getTokenById(string memory tokenId)
        external
        view
        returns (TokenDetail memory)
    {
        require(
            bytes(tokenDetails[tokenId].tokenId).length > 0,
            "ProjectToken: token tidak ditemukan"
        );
        return tokenDetails[tokenId];
    }

    // ─────────────────────────────────────────────
    // CHART & HISTORY TOKEN FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Catat snapshot kepemilikan token untuk keperluan chart.
     *         Setiap panggilan juga otomatis membuat HistoryToken.
     */
    function addChartToken(
        string memory idUser,
        string memory idProjek,
        uint256 nominal,
        uint256 totalNilai
    )
        external
        onlyOwner
        whenNotPaused
        validId(idUser)
        validId(idProjek)
        returns (string memory chartTokenId)
    {
        require(nominal > 0,    "ProjectToken: nominal harus > 0");
        require(totalNilai > 0, "ProjectToken: totalNilai harus > 0");

        // Buat ChartToken
        _chartCounter++;
        chartTokenId = string(
            abi.encodePacked("CTK-", _toString(block.timestamp), "-", _toString(_chartCounter))
        );

        chartTokens[chartTokenId] = ChartToken({
            chartTokenId: chartTokenId,
            idUser:       idUser,
            idProjek:     idProjek,
            nominal:      nominal,
            createdAt:    block.timestamp
        });

        emit ChartTokenCreated(chartTokenId, idUser, idProjek, nominal, block.timestamp);

        // Buat HistoryToken terkait
        _historyCounter++;
        string memory historyTokenId = string(
            abi.encodePacked("HTK-", _toString(block.timestamp), "-", _toString(_historyCounter))
        );

        historyTokens[historyTokenId] = HistoryToken({
            historyTokenId: historyTokenId,
            chartTokenId:   chartTokenId,
            totalNilai:     totalNilai,
            createdAt:      block.timestamp
        });

        emit HistoryTokenCreated(historyTokenId, chartTokenId, totalNilai, block.timestamp);

        return chartTokenId;
    }

    /**
     * @notice Query ChartToken by ID — O(1).
     */
    function getChartTokenById(string memory chartTokenId)
        external
        view
        returns (ChartToken memory)
    {
        require(
            bytes(chartTokens[chartTokenId].chartTokenId).length > 0,
            "ProjectToken: chart token tidak ditemukan"
        );
        return chartTokens[chartTokenId];
    }

    /**
     * @notice Query HistoryToken by ID — O(1).
     */
    function getHistoryTokenById(string memory historyTokenId)
        external
        view
        returns (HistoryToken memory)
    {
        require(
            bytes(historyTokens[historyTokenId].historyTokenId).length > 0,
            "ProjectToken: history token tidak ditemukan"
        );
        return historyTokens[historyTokenId];
    }

    // ─────────────────────────────────────────────
    // EMERGENCY CONTROLS
    // ─────────────────────────────────────────────

    /// @notice Hentikan semua operasi write. Hanya owner.
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Lanjutkan operasi setelah pause. Hanya owner.
    function unpause() external onlyOwner {
        _unpause();
    }

    // ─────────────────────────────────────────────
    // INTERNAL UTILS
    // ─────────────────────────────────────────────

    /// @dev Ganti Strings.sol — tidak perlu import hanya untuk ini.
    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
}
