// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title Qali's Passport
/// @notice Every place a Qali visits on Robinhood Chain, stamped by the Qali's own account.
///         A stamp records when that account got there and which visitor it was, so an early find
///         can be proven later by anyone. Stamps cannot be moved, sold or faked for another account,
///         and the contract has no owner: nobody can change, mint or remove a stamp.
///         Stamps show in wallets as ERC-1155 tokens whose id is the place's address.
contract Passport {
    event Stamped(address indexed explorer, address indexed place, uint256 visitor, uint256 at);
    event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value);

    struct Stamp {
        uint64 at;
        uint64 visitor;
    }

    string private _uri;
    /// @notice explorer => place => its stamp (at = 0 when not visited).
    mapping(address => mapping(address => Stamp)) public stampOf;
    /// @notice place => how many explorers have stamped it.
    mapping(address => uint256) public visitors;
    /// @notice explorer => how many places it has stamped.
    mapping(address => uint256) public stamps;

    error AlreadyStamped();
    error NoPlace();
    error Soulbound();

    constructor(string memory uri_) {
        _uri = uri_;
    }

    /// @notice Stamp `place` for the caller. Returns which visitor the caller was (1 = first ever).
    function stamp(address place) external returns (uint256 number) {
        if (place == address(0)) revert NoPlace();
        if (stampOf[msg.sender][place].at != 0) revert AlreadyStamped();
        number = ++visitors[place];
        stampOf[msg.sender][place] = Stamp(uint64(block.timestamp), uint64(number));
        ++stamps[msg.sender];
        emit Stamped(msg.sender, place, number, block.timestamp);
        emit TransferSingle(msg.sender, address(0), msg.sender, uint256(uint160(place)), 1);
    }

    // ERC-1155 views, so wallets and explorers can show the stamps. Transfers always fail.

    function balanceOf(address account, uint256 id) public view returns (uint256) {
        return stampOf[account][address(uint160(id))].at == 0 ? 0 : 1;
    }

    function balanceOfBatch(address[] calldata accounts, uint256[] calldata ids) external view returns (uint256[] memory out) {
        out = new uint256[](accounts.length);
        for (uint256 i; i < accounts.length; ++i) out[i] = balanceOf(accounts[i], ids[i]);
    }

    function uri(uint256) external view returns (string memory) {
        return _uri;
    }

    function isApprovedForAll(address, address) external pure returns (bool) {
        return false;
    }

    function setApprovalForAll(address, bool) external pure {
        revert Soulbound();
    }

    function safeTransferFrom(address, address, uint256, uint256, bytes calldata) external pure {
        revert Soulbound();
    }

    function safeBatchTransferFrom(address, address, uint256[] calldata, uint256[] calldata, bytes calldata) external pure {
        revert Soulbound();
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 || id == 0xd9b67a26 || id == 0x0e89341c;
    }
}
