// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title DividenDistributor
 * @notice Mengelola pencatatan dan distribusi profit/dividen
 *         kepada para pendana proyek koperasi.
 *
 * CATATAN PENTING:
 *  Contract ini mencatat proporsi dividen (dalam IDR) on-chain
 *  sebagai bukti transparansi. Pembayaran aktual tetap dilakukan
 *  via wallet service (transfer bank / dompet digital), bukan
 *  transfer native ETH, karena sistem ini berjalan di Besu private
 *  chain tanpa nilai ETH nyata.
 *
 * PERUBAHAN DARI VERSI LAMA:
 *  - Ownable + Pausable + ReentrancyGuard
 *  - int256 -> uint256 semua field finansial
 *  - Pisah addDividenProfit dan updateDividenProfit -> satu upsert
 *  - Tambah event DividenClaimed untuk audit trail pembayaran
 *  - Hapus loop getter — query via event logs
 */
contract DividenDistributor is Ownable, Pausable, ReentrancyGuard {

    // ─────────────────────────────────────────────
    // STRUCTS
    // ─────────────────────────────────────────────

    /**
     * @notice Proporsi distribusi profit untuk satu proyek.
     *         Semua field dalam satuan IDR (bukan wei/ether).
     *
     * Penjelasan field:
     *  - pelaksana : bagian profit untuk pelaksana proyek
     *  - pemilik   : bagian untuk pemilik proyek (owner)
     *  - koperasi  : bagian fee untuk koperasi
     *  - pendana   : total bagian untuk semua pendana (dibagi proporsional)
     */
    struct DividenProfit {
        string  idProjek;
        uint256 pelaksana;
        uint256 pemilik;
        uint256 koperasi;
        uint256 pendana;     // total pool untuk semua pendana
        uint256 updatedAt;
    }

    /**
     * @notice Klaim dividen oleh seorang pendana.
     *         Dicatat on-chain sebagai bukti bahwa dividen telah dibayar.
     */
    struct DividenClaim {
        string  idProjek;
        string  idUser;
        uint256 jumlahToken;       // token yang dimiliki saat klaim
        uint256 totalTokenProyek;  // total token beredar saat klaim
        uint256 nominalDiterima;   // IDR yang diterima (dihitung off-chain, dicatat on-chain)
        uint256 claimedAt;
    }

    // ─────────────────────────────────────────────
    // STATE
    // ─────────────────────────────────────────────

    // idProjek -> DividenProfit
    mapping(string => DividenProfit) public dividenProfits;

    // idProjek -> idUser -> sudah klaim periode ini?
    // Key: keccak256(abi.encodePacked(idProjek, idUser))
    mapping(bytes32 => bool) public hasClaimed;

    // ─────────────────────────────────────────────
    // EVENTS
    // ─────────────────────────────────────────────

    event DividenProfitSet(
        string indexed idProjek,
        uint256 pelaksana,
        uint256 pemilik,
        uint256 koperasi,
        uint256 pendana,
        uint256 timestamp
    );

    event DividenClaimed(
        string indexed idProjek,
        string indexed idUser,
        uint256 jumlahToken,
        uint256 totalTokenProyek,
        uint256 nominalDiterima,
        uint256 claimedAt
    );

    event ClaimStatusReset(
        string indexed idProjek,
        uint256 timestamp
    );

    // ─────────────────────────────────────────────
    // CONSTRUCTOR
    // ─────────────────────────────────────────────

    constructor(address initialOwner) {
        _transferOwnership(initialOwner);
    }

    // ─────────────────────────────────────────────
    // MODIFIERS
    // ─────────────────────────────────────────────

    modifier validId(string memory id) {
        require(bytes(id).length > 0, "DividenDistributor: ID tidak boleh kosong");
        _;
    }

    // ─────────────────────────────────────────────
    // DIVIDEN PROFIT FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Set atau update proporsi dividen untuk sebuah proyek.
     *         Bisa dipanggil berulang (upsert) — menggantikan addDividen + updateDividen.
     *         Hanya owner (backend wallet admin).
     *
     * @param idProjek   ID proyek dari database
     * @param pelaksana  Nominal IDR untuk pelaksana
     * @param pemilik    Nominal IDR untuk pemilik proyek
     * @param koperasi   Nominal IDR fee koperasi
     * @param pendana    Nominal IDR total pool pendana
     */
    function setDividenProfit(
        string memory idProjek,
        uint256 pelaksana,
        uint256 pemilik,
        uint256 koperasi,
        uint256 pendana
    )
        external
        onlyOwner
        whenNotPaused
        validId(idProjek)
    {
        require(
            pelaksana > 0 || pemilik > 0 || koperasi > 0 || pendana > 0,
            "DividenDistributor: semua nilai tidak boleh 0"
        );

        dividenProfits[idProjek] = DividenProfit({
            idProjek:  idProjek,
            pelaksana: pelaksana,
            pemilik:   pemilik,
            koperasi:  koperasi,
            pendana:   pendana,
            updatedAt: block.timestamp
        });

        emit DividenProfitSet(idProjek, pelaksana, pemilik, koperasi, pendana, block.timestamp);
    }

    /**
     * @notice Ambil info dividen profit by proyek — O(1).
     */
    function getDividenProfit(string memory idProjek)
        external
        view
        validId(idProjek)
        returns (DividenProfit memory)
    {
        require(
            bytes(dividenProfits[idProjek].idProjek).length > 0,
            "DividenDistributor: dividen profit tidak ditemukan"
        );
        return dividenProfits[idProjek];
    }

    // ─────────────────────────────────────────────
    // DIVIDEN CLAIM FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Catat bahwa seorang pendana telah menerima dividen.
     *         Dipanggil backend SETELAH transfer IDR aktual berhasil.
     *
     * @param idProjek          ID proyek
     * @param idUser            ID pendana
     * @param jumlahToken       Token yang dimiliki pendana saat klaim
     * @param totalTokenProyek  Total token beredar saat klaim
     * @param nominalDiterima   Nominal IDR yang diterima (dihitung backend)
     */
    function recordDividenClaim(
        string memory idProjek,
        string memory idUser,
        uint256 jumlahToken,
        uint256 totalTokenProyek,
        uint256 nominalDiterima
    )
        external
        onlyOwner
        whenNotPaused
        nonReentrant
        validId(idProjek)
        validId(idUser)
    {
        require(jumlahToken > 0,       "DividenDistributor: jumlahToken harus > 0");
        require(totalTokenProyek > 0,  "DividenDistributor: totalTokenProyek harus > 0");
        require(nominalDiterima > 0,   "DividenDistributor: nominalDiterima harus > 0");
        require(
            jumlahToken <= totalTokenProyek,
            "DividenDistributor: jumlahToken melebihi total"
        );

        bytes32 claimKey = keccak256(abi.encodePacked(idProjek, idUser));
        require(!hasClaimed[claimKey], "DividenDistributor: dividen sudah diklaim");

        hasClaimed[claimKey] = true;

        emit DividenClaimed(
            idProjek,
            idUser,
            jumlahToken,
            totalTokenProyek,
            nominalDiterima,
            block.timestamp
        );
    }

    /**
     * @notice Cek apakah pendana sudah klaim dividen periode ini.
     */
    function checkHasClaimed(string memory idProjek, string memory idUser)
        external
        view
        returns (bool)
    {
        bytes32 claimKey = keccak256(abi.encodePacked(idProjek, idUser));
        return hasClaimed[claimKey];
    }

    /**
     * @notice Reset status klaim semua pendana untuk proyek tertentu.
     *         Dipanggil di awal periode distribusi baru.
     *         Tidak bisa reset individual — harus semua atau tidak sama sekali.
     *
     * @dev Reset dilakukan dengan emit event, status aktual direset
     *      via hasClaimed mapping yang di-clear per pendana oleh backend
     *      (backend kirim list idUser yang perlu di-reset).
     */
    function resetClaimStatus(
        string memory idProjek,
        string[] memory idUsers
    )
        external
        onlyOwner
        whenNotPaused
        validId(idProjek)
    {
        require(idUsers.length > 0, "DividenDistributor: list user kosong");
        require(idUsers.length <= 200, "DividenDistributor: max 200 user per reset");

        for (uint256 i = 0; i < idUsers.length; i++) {
            bytes32 claimKey = keccak256(abi.encodePacked(idProjek, idUsers[i]));
            hasClaimed[claimKey] = false;
        }

        emit ClaimStatusReset(idProjek, block.timestamp);
    }

    // ─────────────────────────────────────────────
    // EMERGENCY CONTROLS
    // ─────────────────────────────────────────────

    function pause()   external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
}
