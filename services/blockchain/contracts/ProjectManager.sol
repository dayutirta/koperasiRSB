// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "./ProjectToken.sol";

/**
 * @title ProjectManager
 * @notice Mengelola lifecycle proyek koperasi: create, approve, close.
 *         Juga menyimpan agreement letter dan transaksi pendanaan on-chain.
 *
 * ARSITEKTUR:
 *  - Satu ProjectManager di-deploy sekali untuk seluruh sistem
 *  - Setiap proyek baru akan men-deploy satu ProjectToken baru
 *  - Mapping idProjek -> address ProjectToken disimpan di sini
 *
 * PERUBAHAN DARI VERSI LAMA:
 *  - Ownable: hanya backend wallet yang bisa write
 *  - Pausable: emergency stop
 *  - int256 -> uint256 semua field finansial
 *  - Hapus getAllAgreement() loop — query via event AgreementCreated
 *  - Hapus getAllTransaction() loop — query via event TransaksiCreated
 *  - Agreement mapping pakai string idProjek (bukan integer 1-based)
 *  - Tambah ProjectStatus enum untuk lifecycle yang jelas
 */
contract ProjectManager is Ownable, Pausable {

    // ─────────────────────────────────────────────
    // ENUMS & STRUCTS
    // ─────────────────────────────────────────────

    enum ProjectStatus { PENDING, AKTIF, SELESAI, DITOLAK }

    struct ProjectInfo {
        string        idProjek;
        address       tokenAddress;   // alamat ProjectToken yang di-deploy
        ProjectStatus status;
        uint256       createdAt;
    }

    struct Agreement {
        string  idProjek;
        string  idUser;
        string  namaProyek;
        string  namaPetugas;
        string  alamatPetugas;
        string  namaPemilikProyek;
        string  nik;
        string  noHp;
        string  alamat;
        string  signature;          // hash tanda tangan digital
        string  tandaTangan;        // path file tanda tangan (disimpan di storage)
        uint256 nominalDisetujui;
        uint256 createdAt;
    }

    struct Transaksi {
        string  idUser;
        string  namaUser;
        string  idProjek;
        string  judulProjek;
        string  ownerProjek;
        uint256 jumlahToken;
        uint256 totalNominal;
        uint256 createdAt;
    }

    // ─────────────────────────────────────────────
    // STATE
    // ─────────────────────────────────────────────

    // idProjek (string dari DB) -> info proyek
    mapping(string => ProjectInfo) public projects;

    // idProjek -> agreement (satu agreement per proyek)
    mapping(string => Agreement)   public agreements;

    // ─────────────────────────────────────────────
    // EVENTS — sumber data utama untuk backend query
    // ─────────────────────────────────────────────

    event ProjectCreated(
        string  indexed idProjek,
        address indexed tokenAddress,
        uint256         timestamp
    );

    event ProjectStatusUpdated(
        string  indexed idProjek,
        ProjectStatus   status,
        uint256         timestamp
    );

    event AgreementCreated(
        string indexed idProjek,
        string indexed idUser,
        string         namaProyek,
        string         namaPetugas,
        string         alamatPetugas,
        string         namaPemilikProyek,
        string         nik,
        string         noHp,
        string         alamat,
        string         signature,
        string         tandaTangan,
        uint256        nominalDisetujui,
        uint256        createdAt
    );

    event TransaksiCreated(
        string  indexed idUser,
        string  indexed idProjek,
        string          namaUser,
        string          judulProjek,
        string          ownerProjek,
        uint256         jumlahToken,
        uint256         totalNominal,
        uint256         createdAt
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

    modifier projectExists(string memory idProjek) {
        require(
            bytes(projects[idProjek].idProjek).length > 0,
            "ProjectManager: proyek tidak ditemukan"
        );
        _;
    }

    modifier validId(string memory id) {
        require(bytes(id).length > 0, "ProjectManager: ID tidak boleh kosong");
        _;
    }

    // ─────────────────────────────────────────────
    // PROJECT FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Deploy ProjectToken baru dan daftarkan proyek.
     *         Dipanggil backend saat admin approve pengajuan proyek.
     * @param idProjek  ID proyek dari database
     */
    function createProject(string memory idProjek)
        external
        onlyOwner
        whenNotPaused
        validId(idProjek)
        returns (address tokenAddress)
    {
        require(
            bytes(projects[idProjek].idProjek).length == 0,
            "ProjectManager: proyek sudah ada"
        );

        // Deploy token baru untuk proyek ini
        ProjectToken token = new ProjectToken(idProjek, owner());
        tokenAddress = address(token);

        projects[idProjek] = ProjectInfo({
            idProjek:     idProjek,
            tokenAddress: tokenAddress,
            status:       ProjectStatus.AKTIF,
            createdAt:    block.timestamp
        });

        emit ProjectCreated(idProjek, tokenAddress, block.timestamp);
        return tokenAddress;
    }

    /**
     * @notice Update status proyek (SELESAI, DITOLAK, dll).
     */
    function updateProjectStatus(string memory idProjek, ProjectStatus newStatus)
        external
        onlyOwner
        whenNotPaused
        projectExists(idProjek)
    {
        projects[idProjek].status = newStatus;
        emit ProjectStatusUpdated(idProjek, newStatus, block.timestamp);
    }

    /**
     * @notice Ambil alamat token contract untuk sebuah proyek — O(1).
     */
    function getProjectTokenAddress(string memory idProjek)
        external
        view
        projectExists(idProjek)
        returns (address)
    {
        return projects[idProjek].tokenAddress;
    }

    /**
     * @notice Ambil info lengkap proyek — O(1).
     */
    function getProject(string memory idProjek)
        external
        view
        projectExists(idProjek)
        returns (ProjectInfo memory)
    {
        return projects[idProjek];
    }

    // ─────────────────────────────────────────────
    // AGREEMENT FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Simpan agreement letter on-chain saat perjanjian pendanaan dibuat.
     *         Satu proyek = satu agreement. Tidak bisa overwrite.
     */
    function createAgreementLetter(
        string memory _idProjek,
        string memory _idUser,
        string memory _namaProyek,
        string memory _namaPetugas,
        string memory _alamatPetugas,
        string memory _namaPemilikProyek,
        string memory _nik,
        string memory _noHp,
        string memory _alamat,
        string memory _signature,
        string memory _tandaTangan,
        uint256       _nominalDisetujui
    )
        external
        onlyOwner
        whenNotPaused
        projectExists(_idProjek)
    {
        require(
            bytes(agreements[_idProjek].idProjek).length == 0,
            "ProjectManager: agreement sudah ada untuk proyek ini"
        );
        require(_nominalDisetujui > 0, "ProjectManager: nominal harus > 0");

        agreements[_idProjek] = Agreement({
            idProjek:         _idProjek,
            idUser:           _idUser,
            namaProyek:       _namaProyek,
            namaPetugas:      _namaPetugas,
            alamatPetugas:    _alamatPetugas,
            namaPemilikProyek:_namaPemilikProyek,
            nik:              _nik,
            noHp:             _noHp,
            alamat:           _alamat,
            signature:        _signature,
            tandaTangan:      _tandaTangan,
            nominalDisetujui: _nominalDisetujui,
            createdAt:        block.timestamp
        });

        emit AgreementCreated(
            _idProjek, _idUser, _namaProyek, _namaPetugas, _alamatPetugas,
            _namaPemilikProyek, _nik, _noHp, _alamat, _signature, _tandaTangan,
            _nominalDisetujui, block.timestamp
        );
    }

    /**
     * @notice Ambil agreement by idProjek — O(1).
     */
    function getAgreement(string memory idProjek)
        external
        view
        projectExists(idProjek)
        returns (Agreement memory)
    {
        require(
            bytes(agreements[idProjek].idProjek).length > 0,
            "ProjectManager: agreement tidak ditemukan"
        );
        return agreements[idProjek];
    }

    // ─────────────────────────────────────────────
    // TRANSAKSI FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Catat transaksi pendanaan on-chain.
     *         Data lengkap tersedia via event TransaksiCreated.
     */
    function addTransaction(
        string memory idUser,
        string memory namaUser,
        string memory idProjek,
        string memory judulProjek,
        string memory ownerProjek,
        uint256 jumlahToken,
        uint256 totalNominal
    )
        external
        onlyOwner
        whenNotPaused
        validId(idUser)
        projectExists(idProjek)
    {
        require(jumlahToken > 0,  "ProjectManager: jumlahToken harus > 0");
        require(totalNominal > 0, "ProjectManager: totalNominal harus > 0");

        emit TransaksiCreated(
            idUser, idProjek, namaUser, judulProjek, ownerProjek,
            jumlahToken, totalNominal, block.timestamp
        );
    }

    // ─────────────────────────────────────────────
    // EMERGENCY CONTROLS
    // ─────────────────────────────────────────────

    function pause()   external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
}
