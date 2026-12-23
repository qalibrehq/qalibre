// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title Qalibre Souvenirs
/// @notice Minimal ERC-1155 for the keepsakes Qali brings home. Each destination is allowed to mint
///         its own souvenir ids; nobody else can mint. Souvenirs are freely transferable.
contract Souvenirs {
    event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value);
    event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event URI(string value, uint256 indexed id);
    event MinterSet(address indexed minter, uint256 indexed id, bool allowed);
    event OwnerChanged(address indexed owner);

    address public owner;
    mapping(address => mapping(uint256 => uint256)) public balanceOf;
    mapping(address => mapping(address => bool)) public isApprovedForAll;
    mapping(uint256 => mapping(address => bool)) public minterOf;
    mapping(uint256 => string) private _uri;

    error NotOwner();
    error NotMinter();
    error NotAuthorized();
    error UnsafeRecipient();
    error LengthMismatch();

    constructor(address owner_) {
        owner = owner_;
        emit OwnerChanged(owner_);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function setOwner(address owner_) external onlyOwner {
        owner = owner_;
        emit OwnerChanged(owner_);
    }

    /// @notice Lets a destination mint one souvenir id, and sets that id's metadata.
    function setMinter(address minter, uint256 id, bool allowed, string calldata uri_) external onlyOwner {
        minterOf[id][minter] = allowed;
        if (bytes(uri_).length != 0) {
            _uri[id] = uri_;
            emit URI(uri_, id);
        }
        emit MinterSet(minter, id, allowed);
    }

    function mint(address to, uint256 id, uint256 amount) external {
        if (!minterOf[id][msg.sender]) revert NotMinter();
        balanceOf[to][id] += amount;
        emit TransferSingle(msg.sender, address(0), to, id, amount);
        _checkReceiver(msg.sender, address(0), to, id, amount, "");
    }

    function uri(uint256 id) external view returns (string memory) {
        return _uri[id];
    }

    function setApprovalForAll(address operator, bool approved) external {
        isApprovedForAll[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes calldata data) external {
        if (msg.sender != from && !isApprovedForAll[from][msg.sender]) revert NotAuthorized();
        balanceOf[from][id] -= amount;
        balanceOf[to][id] += amount;
        emit TransferSingle(msg.sender, from, to, id, amount);
        _checkReceiver(msg.sender, from, to, id, amount, data);
    }

    function safeBatchTransferFrom(address from, address to, uint256[] calldata ids, uint256[] calldata amounts, bytes calldata data) external {
        if (ids.length != amounts.length) revert LengthMismatch();
        if (msg.sender != from && !isApprovedForAll[from][msg.sender]) revert NotAuthorized();
        for (uint256 i; i < ids.length; ++i) {
            balanceOf[from][ids[i]] -= amounts[i];
            balanceOf[to][ids[i]] += amounts[i];
        }
        emit TransferBatch(msg.sender, from, to, ids, amounts);
        if (to.code.length != 0) {
            if (IERC1155Receiver(to).onERC1155BatchReceived(msg.sender, from, ids, amounts, data) != IERC1155Receiver.onERC1155BatchReceived.selector) revert UnsafeRecipient();
        } else if (to == address(0)) revert UnsafeRecipient();
    }

    function balanceOfBatch(address[] calldata owners, uint256[] calldata ids) external view returns (uint256[] memory out) {
        if (owners.length != ids.length) revert LengthMismatch();
        out = new uint256[](owners.length);
        for (uint256 i; i < owners.length; ++i) out[i] = balanceOf[owners[i]][ids[i]];
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 || id == 0xd9b67a26 || id == 0x0e89341c;
    }

    function _checkReceiver(address operator, address from, address to, uint256 id, uint256 amount, bytes memory data) private {
        if (to.code.length != 0) {
            if (IERC1155Receiver(to).onERC1155Received(operator, from, id, amount, data) != IERC1155Receiver.onERC1155Received.selector) revert UnsafeRecipient();
        } else if (to == address(0)) revert UnsafeRecipient();
    }
}

interface IERC1155Receiver {
    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external returns (bytes4);
    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata) external returns (bytes4);
}
